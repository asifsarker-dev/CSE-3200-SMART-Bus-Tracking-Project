const express = require('express');
const { z } = require('zod');
const Bus = require('../models/Bus');
const Route = require('../models/Route');
const Fare = require('../models/Fare');
const Trip = require('../models/Trip');
const { requireAuth } = require('../middleware/auth');
const { validate, objectIdSchema } = require('../middleware/validate');

const router = express.Router();

const startTripSchema = z.object({
  busId: objectIdSchema,
  routeId: objectIdSchema,
  direction: z.enum(['UP', 'DOWN']).optional().default('UP'),
});

// FR-01: Start conductor shift bound to bus and route
router.post('/start', requireAuth, validate(startTripSchema), async (req, res, next) => {
  try {
    const { busId, routeId, direction } = req.body;
    const conductorId = req.user.userId;

    const [bus, route, fareRule] = await Promise.all([
      Bus.findById(busId),
      Route.findById(routeId).lean(),
      Fare.findOne({ routeId, isActive: true }).sort({ version: -1 }).lean(),
    ]);

    if (!bus) return res.status(404).json({ error: 'Bus not found' });
    if (!route || !route.isActive) return res.status(404).json({ error: 'Active route not found' });
    if (!fareRule) return res.status(404).json({ error: 'Active fare rule not found' });

    const trip = await Trip.create({
      busId,
      conductorId,
      routeId,
      fareRuleId: fareRule._id,
      direction,
      status: 'ACTIVE',
    });

    bus.activeTripId = trip._id;
    await bus.save();

    return res.status(201).json({ trip, route, fareRule });
  } catch (err) {
    return next(err);
  }
});

// FR-10: End shift and return financial settlement summary
router.post('/:tripId/end', requireAuth, async (req, res, next) => {
  try {
    const parsedId = objectIdSchema.safeParse(req.params.tripId);
    if (!parsedId.success) {
      return res.status(400).json({ error: 'Invalid trip ID format' });
    }

    const trip = await Trip.findById(parsedId.data);
    if (!trip) return res.status(404).json({ error: 'Trip not found' });
    if (trip.conductorId.toString() !== req.user.userId && req.user.role !== 'admin') {
      return res.status(403).json({ error: 'Not authorized to close this trip' });
    }
    if (trip.status === 'CLOSED') {
      return res.status(409).json({ error: 'Trip is already closed' });
    }

    trip.status = 'CLOSED';
    trip.endTime = new Date();
    await trip.save();

    await Bus.updateOne({ _id: trip.busId, activeTripId: trip._id }, { $set: { activeTripId: null } });

    return res.json({
      tripId: trip._id,
      status: trip.status,
      startTime: trip.startTime,
      endTime: trip.endTime,
      totalTicketsIssued: trip.totalTicketsIssued,
      totalRevenue: trip.totalRevenue,
    });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
