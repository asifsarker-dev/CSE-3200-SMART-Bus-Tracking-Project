const mongoose = require('mongoose');

// FR-07, TSK-501: Simulated passenger door sensor event log
const passengerCountSchema = new mongoose.Schema(
  {
    tripId: { type: mongoose.Schema.Types.ObjectId, ref: 'Trip', required: true },
    busId: { type: mongoose.Schema.Types.ObjectId, ref: 'Bus', required: true },
    stopId: { type: String, required: true, trim: true },
    eventType: { type: String, enum: ['BOARDING', 'ALIGHTING'], required: true },
    door: { type: String, enum: ['FRONT', 'REAR'], default: 'FRONT' },
    countAfterEvent: { type: Number, required: true, min: 0 },
    anomalyFlag: { type: Boolean, default: false },
    timestamp: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

passengerCountSchema.index({ tripId: 1, timestamp: -1 });

module.exports = mongoose.model('PassengerCount', passengerCountSchema);
