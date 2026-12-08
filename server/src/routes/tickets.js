const express = require('express');
const { v4: uuidv4 } = require('uuid');
const { z } = require('zod');
const Trip = require('../models/Trip');
const Route = require('../models/Route');
const Fare = require('../models/Fare');
const Ticket = require('../models/Ticket');
const { requireAuth } = require('../middleware/auth');
const { validate, objectIdSchema } = require('../middleware/validate');
const { calculateFare } = require('../utils/fareCalculator');
const { signTicketPayload, verifyTicketSignature } = require('../utils/crypto');

const router = express.Router();

const issueTicketSchema = z.object({
  tripId: objectIdSchema,
  fromStopId: z.string().min(1).max(40),
  toStopId: z.string().min(1).max(40),
  passengerCategory: z.enum(['REGULAR', 'STUDENT', 'SENIOR']).optional().default('REGULAR'),
  passengerCount: z.number().int().min(1).max(20).optional().default(1),
});

const verifyTicketSchema = z.object({
  ticketUuid: z.string().min(3).max(120),
  tripId: objectIdSchema.optional(),
});

const offlineTicketItemSchema = z.object({
  ticketUuid: z.string().min(5).max(120),
  tripId: objectIdSchema,
  fromStopId: z.string().min(1).max(40),
  toStopId: z.string().min(1).max(40),
  passengerCategory: z.enum(['REGULAR', 'STUDENT', 'SENIOR']).optional().default('REGULAR'),
  passengerCount: z.number().int().min(1).max(20).optional().default(1),
  issuedAt: z.coerce.date(),
  qrSignature: z.string().min(8).max(256).optional(),
});

const syncTicketsSchema = z.object({
  tickets: z.array(offlineTicketItemSchema).min(1).max(100),
});

// FR-03: Issue digital ticket with HMAC-SHA256 QR signature
router.post('/issue', requireAuth, validate(issueTicketSchema), async (req, res, next) => {
  try {
    const { tripId, fromStopId, toStopId, passengerCategory, passengerCount } = req.body;

    const trip = await Trip.findById(tripId);
    if (!trip || trip.status !== 'ACTIVE') {
      return res.status(404).json({ error: 'Active trip not found' });
    }
    if (trip.conductorId.toString() !== req.user.userId && req.user.role !== 'admin') {
      return res.status(403).json({ error: 'Not authorized to issue tickets for this trip' });
    }

    const [route, fareRule] = await Promise.all([
      Route.findById(trip.routeId).lean(),
      Fare.findById(trip.fareRuleId).lean(),
    ]);

    if (!route || !fareRule) {
      return res.status(404).json({ error: 'Route or fare rule missing for this trip' });
    }

    const fareResult = calculateFare({
      stops: route.stops,
      fareRule,
      fromStopId,
      toStopId,
      passengerCategory,
      passengerCount,
    });

    const ticketUuid = `TKT-${uuidv4()}`;
    const issuedAt = new Date();
    const qrSignature = signTicketPayload({
      ticketUuid,
      tripId: trip._id.toString(),
      fromStopId,
      toStopId,
      fareAmount: fareResult.totalFare,
      issuedAt,
    });

    const ticket = await Ticket.create({
      ticketUuid,
      tripId: trip._id,
      busId: trip.busId,
      conductorId: req.user.userId,
      fromStopId,
      toStopId,
      passengerCategory,
      passengerCount,
      fareAmount: fareResult.totalFare,
      fareVersionUsed: fareResult.fareVersionUsed,
      qrSignature,
      issuedOffline: false,
      issuedAt,
      syncedAt: issuedAt,
      status: 'VALID',
    });

    const updatedTrip = await Trip.findByIdAndUpdate(
      trip._id,
      { $inc: { totalTicketsIssued: passengerCount, totalRevenue: fareResult.totalFare } },
      { new: true }
    );

    return res.status(201).json({
      ticket,
      qrPayload: JSON.stringify({
        ticketUuid: ticket.ticketUuid,
        tripId: ticket.tripId,
        fromStopId: ticket.fromStopId,
        toStopId: ticket.toStopId,
        fareAmount: ticket.fareAmount,
        issuedAt: ticket.issuedAt,
        qrSignature: ticket.qrSignature,
      }),
      tripTotals: {
        totalTicketsIssued: updatedTrip.totalTicketsIssued,
        totalRevenue: updatedTrip.totalRevenue,
      },
    });
  } catch (err) {
    return next(err);
  }
});

// FR-04: On-board ticket verification
router.post('/verify', requireAuth, validate(verifyTicketSchema), async (req, res, next) => {
  try {
    const { ticketUuid, tripId } = req.body;
    const ticket = await Ticket.findOne({ ticketUuid }).lean();

    if (!ticket) {
      return res.status(404).json({ valid: false, status: 'INVALID', reason: 'Ticket not found' });
    }

    if (!verifyTicketSignature(ticket)) {
      return res.status(400).json({ valid: false, status: 'INVALID', reason: 'Signature mismatch' });
    }

    if (tripId && ticket.tripId.toString() !== tripId) {
      return res.status(400).json({ valid: false, status: 'INVALID', reason: 'Ticket belongs to another trip' });
    }

    if (ticket.status !== 'VALID') {
      return res.status(400).json({ valid: false, status: ticket.status, reason: 'Ticket already used or expired' });
    }

    return res.json({ valid: true, status: 'VALID', ticket });
  } catch (err) {
    return next(err);
  }
});

// FR-06, NFR-02, TSK-505: Idempotent offline ticket batch reconciliation
router.post('/sync', requireAuth, validate(syncTicketsSchema), async (req, res, next) => {
  try {
    const { tickets } = req.body;
    const syncedTicketUuids = [];
    const duplicateTicketUuids = [];
    const failedTickets = [];

    const tripCache = new Map();
    const routeCache = new Map();
    const fareCache = new Map();

    for (const item of tickets) {
      try {
        let trip = tripCache.get(item.tripId);
        if (!trip) {
          trip = await Trip.findById(item.tripId).lean();
          if (trip) tripCache.set(item.tripId, trip);
        }

        if (!trip) {
          failedTickets.push({ ticketUuid: item.ticketUuid, reason: 'Trip not found' });
          continue;
        }
        if (trip.conductorId.toString() !== req.user.userId && req.user.role !== 'admin') {
          failedTickets.push({ ticketUuid: item.ticketUuid, reason: 'Unauthorized trip' });
          continue;
        }

        const routeKey = trip.routeId.toString();
        let route = routeCache.get(routeKey);
        if (!route) {
          route = await Route.findById(trip.routeId).lean();
          if (route) routeCache.set(routeKey, route);
        }

        const fareKey = trip.fareRuleId.toString();
        let fareRule = fareCache.get(fareKey);
        if (!fareRule) {
          fareRule = await Fare.findById(trip.fareRuleId).lean();
          if (fareRule) fareCache.set(fareKey, fareRule);
        }

        if (!route || !fareRule) {
          failedTickets.push({ ticketUuid: item.ticketUuid, reason: 'Route or fare rule missing' });
          continue;
        }

        const fareResult = calculateFare({
          stops: route.stops,
          fareRule,
          fromStopId: item.fromStopId,
          toStopId: item.toStopId,
          passengerCategory: item.passengerCategory,
          passengerCount: item.passengerCount,
        });

        const qrSignature =
          item.qrSignature ||
          signTicketPayload({
            ticketUuid: item.ticketUuid,
            tripId: trip._id.toString(),
            fromStopId: item.fromStopId,
            toStopId: item.toStopId,
            fareAmount: fareResult.totalFare,
            issuedAt: item.issuedAt,
          });

        const upsertRes = await Ticket.updateOne(
          { ticketUuid: item.ticketUuid },
          {
            $setOnInsert: {
              ticketUuid: item.ticketUuid,
              tripId: trip._id,
              busId: trip.busId,
              conductorId: trip.conductorId,
              fromStopId: item.fromStopId,
              toStopId: item.toStopId,
              passengerCategory: item.passengerCategory,
              passengerCount: item.passengerCount,
              fareAmount: fareResult.totalFare,
              fareVersionUsed: fareResult.fareVersionUsed,
              qrSignature,
              issuedOffline: true,
              issuedAt: item.issuedAt,
              syncedAt: new Date(),
              status: 'VALID',
            },
          },
          { upsert: true }
        );

        if (upsertRes.upsertedCount === 1) {
          await Trip.updateOne(
            { _id: trip._id },
            {
              $inc: {
                totalTicketsIssued: item.passengerCount,
                totalRevenue: fareResult.totalFare,
              },
            }
          );
          syncedTicketUuids.push(item.ticketUuid);
        } else {
          // Duplicate retry: never increment trip revenue twice (NFR-02)
          duplicateTicketUuids.push(item.ticketUuid);
        }
      } catch (itemErr) {
        failedTickets.push({
          ticketUuid: item.ticketUuid,
          reason: itemErr.message || 'Sync failed',
        });
      }
    }

    return res.json({
      syncedTicketUuids,
      duplicateTicketUuids,
      failedTickets,
      summary: {
        received: tickets.length,
        newlySynced: syncedTicketUuids.length,
        duplicatesSkipped: duplicateTicketUuids.length,
        failed: failedTickets.length,
      },
    });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
