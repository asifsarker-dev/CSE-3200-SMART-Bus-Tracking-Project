const mongoose = require('mongoose');

// FR-03, FR-04, FR-05, FR-06: Digital ticket with HMAC signature and fare snapshot
const ticketSchema = new mongoose.Schema(
  {
    ticketUuid: { type: String, required: true, unique: true, trim: true },
    tripId: { type: mongoose.Schema.Types.ObjectId, ref: 'Trip', required: true },
    busId: { type: mongoose.Schema.Types.ObjectId, ref: 'Bus', required: true },
    conductorId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    fromStopId: { type: String, required: true, trim: true },
    toStopId: { type: String, required: true, trim: true },
    passengerCategory: {
      type: String,
      enum: ['REGULAR', 'STUDENT', 'SENIOR'],
      default: 'REGULAR',
    },
    passengerCount: { type: Number, default: 1, min: 1 },
    fareAmount: { type: Number, required: true, min: 0 },
    fareVersionUsed: { type: Number, required: true, min: 1 },
    qrSignature: { type: String, required: true },
    issuedOffline: { type: Boolean, default: false },
    issuedAt: { type: Date, default: Date.now },
    syncedAt: { type: Date, default: null },
    status: { type: String, enum: ['VALID', 'USED', 'EXPIRED'], default: 'VALID' },
  },
  { timestamps: true }
);

ticketSchema.index({ tripId: 1, issuedAt: -1 });

module.exports = mongoose.model('Ticket', ticketSchema);
