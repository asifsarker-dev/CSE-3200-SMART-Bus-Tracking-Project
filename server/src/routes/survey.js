const express = require('express');
const { z } = require('zod');
const SurveyResponse = require('../models/SurveyResponse');
const { validate } = require('../middleware/validate');

const router = express.Router();

const createSurveySchema = z.object({
  studentId: z.string().trim().min(3, 'ID is required').max(30),
  name: z.string().trim().min(2, 'Name is required').max(100),
  frequency: z.enum(['Daily', '3-4 Days/Week', 'Weekly', 'Occasional']).optional().default('Daily'),
  mainIssue: z.string().trim().min(2, 'Issue selection is required').max(120),
  feedback: z.string().trim().min(4, 'Please write a short feedback').max(500),
});

// Public submission from /form
router.post('/responses', validate(createSurveySchema), async (req, res, next) => {
  try {
    const entry = await SurveyResponse.create({
      studentId: req.body.studentId,
      name: req.body.name,
      frequency: req.body.frequency,
      mainIssue: req.body.mainIssue,
      feedback: req.body.feedback,
      submittedAt: new Date(),
    });
    return res.status(201).json({ message: 'Response recorded', response: entry });
  } catch (err) {
    return next(err);
  }
});

// Password-protected view of all collected responses
router.post('/responses/list', async (req, res, next) => {
  try {
    const expected = process.env.SURVEY_VIEW_PASSWORD || '123456';
    const provided = String(req.body?.password || '');
    if (provided !== expected) {
      return res.status(401).json({ error: 'Incorrect password' });
    }
    const responses = await SurveyResponse.find({}).sort({ submittedAt: -1 }).lean();
    return res.json({ responses });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
