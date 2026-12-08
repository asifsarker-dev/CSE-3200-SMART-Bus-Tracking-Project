const express = require('express');
const { z } = require('zod');
const Bus = require('../models/Bus');
const Trip = require('../models/Trip');
const PassengerCount = require('../models/PassengerCount');
const { validate, objectIdSchema } = require('../middleware/validate');
const { computeOccupancyStatus } = require('../utils/occupancy');

const router = express.Router();

const sensorEventSchema = z.object({
  busId: objectIdSchema,
  tripId: objectIdSchema.optional(),
  stopId: z.string().min(1).max(40),
  eventType: z.enum(['BOARDING', 'ALIGHTING']),
  door: z.enum(['FRONT', 'REAR']).optional().default('FRONT'),
  timestamp: z.coerce.date().optional(),
});

// FR-07, FR-08, TSK-501, TSK-502: Ingest simulated sensor event & update live occupancy
router.post('/event', validate(sensorEventSchema), async (req, res, next) => {
  try {
    const { busId, tripId, stopId, eventType, door, timestamp } = req.body;

    const bus = await Bus.findById(busId);
    if (!bus) {
      return res.status(404).json({ error: 'Bus not found' });
    }

    const activeTripId = tripId || bus.activeTripId;
    if (!activeTripId) {
      return res.status(409).json({ error: 'Bus does not have an active trip' });
    }

    const delta = eventType === 'BOARDING' ? 1 : -1;
    const previousCount = Math.max(0, bus.currentOccupancy || 0);
    const anomalyFlag = eventType === 'ALIGHTING' && previousCount === 0;

    // Atomic pipeline update on MongoDB to clamp occupancy >= 0 (TSK-303)
    const updatedBus = await Bus.findOneAndUpdate(
      { _id: busId },
      [
        {
          $set: {
            currentOccupancy: {
              $max: [0, { $add: [{ $ifNull: ['$currentOccupancy', 0] }, delta] }],
            },
          },
        },
      ],
      { new: true }
    );

    const status = computeOccupancyStatus(
      updatedBus.currentOccupancy,
      updatedBus.seatingCapacity,
      updatedBus.maxTotalCapacity
    );

    if (updatedBus.crowdTier !== status.crowdTier) {
      await Bus.updateOne({ _id: busId }, { $set: { crowdTier: status.crowdTier } });
    }

    const tripInc =
      eventType === 'BOARDING' ? { totalSensorBoardings: 1 } : { totalSensorAlightings: 1 };
    await Trip.updateOne({ _id: activeTripId }, { $inc: tripInc });

    const logEntry = await PassengerCount.create({
      tripId: activeTripId,
      busId,
      stopId,
      eventType,
      door,
      countAfterEvent: status.currentOccupancy,
      anomalyFlag,
      timestamp: timestamp || new Date(),
    });

    return res.status(201).json({
      busId,
      tripId: activeTripId,
      ...status,
      anomalyFlag,
      logId: logEntry._id,
    });
  } catch (err) {
    return next(err);
  }
});

// FR-08, FR-09, TSK-502: Live bus occupancy status for commuters & dashboards
router.get('/occupancy', async (req, res, next) => {
  try {
    const { busId, routeId } = req.query;

    if (busId) {
      const parsed = objectIdSchema.safeParse(busId);
      if (!parsed.success) return res.status(400).json({ error: 'Invalid busId format' });

      const bus = await Bus.findById(parsed.data).lean();
      if (!bus) return res.status(404).json({ error: 'Bus not found' });

      return res.json({
        busId: bus._id,
        registrationNumber: bus.registrationNumber,
        seatingCapacity: bus.seatingCapacity,
        maxTotalCapacity: bus.maxTotalCapacity,
        activeTripId: bus.activeTripId,
        ...computeOccupancyStatus(
          bus.currentOccupancy,
          bus.seatingCapacity,
          bus.maxTotalCapacity
        ),
      });
    }

    let filter = {};
    if (routeId) {
      const parsedRoute = objectIdSchema.safeParse(routeId);
      if (!parsedRoute.success) return res.status(400).json({ error: 'Invalid routeId format' });
      const activeTrips = await Trip.find({ routeId: parsedRoute.data, status: 'ACTIVE' })
        .select('busId')
        .lean();
      const busIds = activeTrips.map((t) => t.busId);
      filter = { _id: { $in: busIds } };
    }

    const buses = await Bus.find(filter).sort({ registrationNumber: 1 }).lean();
    const results = buses.map((bus) => ({
      busId: bus._id,
      registrationNumber: bus.registrationNumber,
      seatingCapacity: bus.seatingCapacity,
      maxTotalCapacity: bus.maxTotalCapacity,
      activeTripId: bus.activeTripId,
      ...computeOccupancyStatus(
        bus.currentOccupancy,
        bus.seatingCapacity,
        bus.maxTotalCapacity
      ),
    }));

    return res.json({ buses: results });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
