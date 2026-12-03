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

module.exports = router;
