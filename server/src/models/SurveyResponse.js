const mongoose = require('mongoose');

const surveyResponseSchema = new mongoose.Schema(
  {
    studentId: { type: String, required: true, trim: true, maxlength: 30 },
    name: { type: String, required: true, trim: true, maxlength: 100 },
    frequency: {
      type: String,
      enum: ['Daily', '3-4 Days/Week', 'Weekly', 'Occasional'],
      default: 'Daily',
    },
    mainIssue: { type: String, required: true, trim: true, maxlength: 120 },
    feedback: { type: String, required: true, trim: true, maxlength: 500 },
    submittedAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

surveyResponseSchema.index({ submittedAt: -1 });

module.exports = mongoose.model('SurveyResponse', surveyResponseSchema);
