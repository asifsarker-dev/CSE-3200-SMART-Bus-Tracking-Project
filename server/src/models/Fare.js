const mongoose = require('mongoose');

// FR-02, TSK-303: Immutable versioned fare rules
const fareSchema = new mongoose.Schema(
  {
    routeId: { type: mongoose.Schema.Types.ObjectId, ref: 'Route', required: true },
    version: { type: Number, required: true, min: 1 },
    baseFare: { type: Number, required: true, min: 0 },
    perKmRate: { type: Number, required: true, min: 0 },
    minimumFare: { type: Number, required: true, min: 0 },
    studentDiscountRate: { type: Number, default: 0.5, min: 0, max: 1 },
    seniorDiscountRate: { type: Number, default: 0.3, min: 0, max: 1 },
    effectiveFrom: { type: Date, default: Date.now },
    effectiveTo: { type: Date, default: null },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

fareSchema.index({ routeId: 1, isActive: 1, version: -1 });

module.exports = mongoose.model('Fare', fareSchema);
