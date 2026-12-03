const mongoose = require('mongoose');

const stopSchema = new mongoose.Schema(
  {
    stopId: { type: String, required: true, trim: true },
    stopName: { type: String, required: true, trim: true },
    order: { type: Number, required: true, min: 1 },
    distanceFromStartKm: { type: Number, required: true, min: 0 },
  },
  { _id: false }
);

// FR-02, FR-09: Bus routes and ordered stops
const routeSchema = new mongoose.Schema(
  {
    routeCode: { type: String, required: true, unique: true, trim: true },
    routeName: { type: String, required: true, trim: true },
    stops: { type: [stopSchema], required: true },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Route', routeSchema);
