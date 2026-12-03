const express = require('express');
const { z } = require('zod');
const Fare = require('../models/Fare');
const Route = require('../models/Route');
const { requireAuth } = require('../middleware/auth');
const { validate, objectIdSchema } = require('../middleware/validate');
const { calculateFare } = require('../utils/fareCalculator');

const router = express.Router();

const calculateFareQuerySchema = z.object({
  routeId: objectIdSchema,
  fromStopId: z.string().min(1).max(40),
  toStopId: z.string().min(1).max(40),
  passengerCategory: z.enum(['REGULAR', 'STUDENT', 'SENIOR']).optional().default('REGULAR'),
  passengerCount: z.coerce.number().int().min(1).max(20).optional().default(1),
});

// FR-02: Distance-based fare calculation
router.get('/calculate', requireAuth, validate(calculateFareQuerySchema, 'query'), async (req, res, next) => {
  try {
    const { routeId, fromStopId, toStopId, passengerCategory, passengerCount } = req.query;

    const route = await Route.findById(routeId).lean();
    if (!route || !route.isActive) {
      return res.status(404).json({ error: 'Active route not found' });
    }

    const fareRule = await Fare.findOne({ routeId, isActive: true }).sort({ version: -1 }).lean();
    if (!fareRule) {
      return res.status(404).json({ error: 'Active fare rule not found for this route' });
    }

    const fareResult = calculateFare({
      stops: route.stops,
      fareRule,
      fromStopId,
      toStopId,
      passengerCategory,
      passengerCount,
    });

    return res.json(fareResult);
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
