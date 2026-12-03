const mongoose = require('mongoose');

// DES-02, FR-08: Bus registration and live occupancy register
const busSchema = new mongoose.Schema(
  {
    registrationNumber: { type: String, required: true, unique: true, trim: true },
    seatingCapacity: { type: Number, required: true, min: 1 },
    maxTotalCapacity: { type: Number, required: true, min: 1 },
    currentOccupancy: { type: Number, default: 0, min: 0 },
    crowdTier: {
      type: String,
      enum: ['SEATS_AVAILABLE', 'STANDING_ONLY', 'OVERCROWDED'],
      default: 'SEATS_AVAILABLE',
    },
    activeTripId: { type: mongoose.Schema.Types.ObjectId, ref: 'Trip', default: null },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Bus', busSchema);
