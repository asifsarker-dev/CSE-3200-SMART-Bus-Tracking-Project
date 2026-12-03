const mongoose = require('mongoose');

// FR-01, FR-10, TSK-303: Conductor shift bound to a bus and route
const tripSchema = new mongoose.Schema(
  {
    busId: { type: mongoose.Schema.Types.ObjectId, ref: 'Bus', required: true },
    conductorId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    routeId: { type: mongoose.Schema.Types.ObjectId, ref: 'Route', required: true },
    fareRuleId: { type: mongoose.Schema.Types.ObjectId, ref: 'Fare', required: true },
    direction: { type: String, enum: ['UP', 'DOWN'], default: 'UP' },
    startTime: { type: Date, default: Date.now },
    endTime: { type: Date, default: null },
    status: { type: String, enum: ['ACTIVE', 'CLOSED'], default: 'ACTIVE' },
    totalTicketsIssued: { type: Number, default: 0, min: 0 },
    totalRevenue: { type: Number, default: 0, min: 0 },
    totalSensorBoardings: { type: Number, default: 0, min: 0 },
    totalSensorAlightings: { type: Number, default: 0, min: 0 },
  },
  { timestamps: true }
);

// TSK-303: Prevent two active shifts on the same bus at the same time
tripSchema.index(
  { busId: 1 },
  { unique: true, partialFilterExpression: { status: 'ACTIVE' } }
);
tripSchema.index({ conductorId: 1, startTime: -1 });

module.exports = mongoose.model('Trip', tripSchema);
