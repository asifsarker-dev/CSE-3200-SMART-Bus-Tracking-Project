const express = require('express');
const Trip = require('../models/Trip');
const { requireAuth } = require('../middleware/auth');
const { objectIdSchema } = require('../middleware/validate');

const router = express.Router();

// FR-11: Fleet Operator Revenue Audit & Leakage Detection (Delta = N_counted - N_ticketed)
router.get('/audit', requireAuth, async (req, res, next) => {
  try {
    const { tripId, busId } = req.query;
    const filter = {};

    if (tripId) {
      const parsed = objectIdSchema.safeParse(tripId);
      if (!parsed.success) return res.status(400).json({ error: 'Invalid tripId format' });
      filter._id = parsed.data;
    }
    if (busId) {
      const parsed = objectIdSchema.safeParse(busId);
      if (!parsed.success) return res.status(400).json({ error: 'Invalid busId format' });
      filter.busId = parsed.data;
    }

    const trips = await Trip.find(filter).sort({ startTime: -1 }).limit(50).lean();
    const reports = trips.map((trip) => {
      const counted = trip.totalSensorBoardings || 0;
      const ticketed = trip.totalTicketsIssued || 0;
      const discrepancy = counted - ticketed;
      return {
        tripId: trip._id,
        busId: trip.busId,
        status: trip.status,
        startTime: trip.startTime || null,
        endTime: trip.endTime || null,
        totalSensorBoardings: counted,
        totalSensorAlightings: trip.totalSensorAlightings || 0,
        totalTicketsIssued: ticketed,
        totalRevenue: trip.totalRevenue || 0,
        discrepancy,
        leakageRisk: discrepancy > 5 ? 'HIGH' : discrepancy > 0 ? 'LOW' : 'NONE',
      };
    });

    return res.json({ reports });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
