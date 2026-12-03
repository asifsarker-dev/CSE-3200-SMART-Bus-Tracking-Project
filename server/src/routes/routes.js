const express = require('express');
const Route = require('../models/Route');
const Bus = require('../models/Bus');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();

// FR-01, FR-02, FR-09: Get active routes & stops
router.get('/', requireAuth, async (_req, res, next) => {
  try {
    const routes = await Route.find({ isActive: true }).sort({ routeCode: 1 }).lean();
    const buses = await Bus.find().sort({ registrationNumber: 1 }).lean();
    return res.json({ routes, buses });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
