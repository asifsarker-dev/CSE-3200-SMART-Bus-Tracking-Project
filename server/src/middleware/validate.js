const mongoose = require('mongoose');
const { z } = require('zod');

// TSK-406 / SEC-01: Recursively strip MongoDB operator keys ($ / .) from user input
function sanitizeValue(value) {
  if (Array.isArray(value)) {
    return value.map(sanitizeValue);
  }
  if (value && typeof value === 'object') {
    const clean = {};
    for (const [key, val] of Object.entries(value)) {
      if (key.startsWith('$') || key.includes('.')) {
        continue;
      }
      clean[key] = sanitizeValue(val);
    }
    return clean;
  }
  if (typeof value === 'string') {
    return value.trim();
  }
  return value;
}

/**
 * Middleware to sanitize req.body and req.query against NoSQL operator injection (SEC-01).
 */
function sanitizeInputs(req, _res, next) {
  if (req.body && typeof req.body === 'object') {
    req.body = sanitizeValue(req.body);
  }
  if (req.query && typeof req.query === 'object') {
    req.query = sanitizeValue(req.query);
  }
  next();
}

/**
 * Zod validation middleware factory for request body or query (TSK-406 / SEC-01).
 */
function validate(schema, source = 'body') {
  return (req, res, next) => {
    const result = schema.safeParse(req[source]);
    if (!result.success) {
      return res.status(400).json({
        error: 'Validation failed',
        details: result.error.issues.map((issue) => ({
          field: issue.path.join('.') || source,
          message: issue.message,
        })),
      });
    }
    req[source] = result.data;
    return next();
  };
}

/**
 * Reusable Zod schema for MongoDB ObjectId strings.
 */
const objectIdSchema = z
  .string()
  .refine((val) => mongoose.Types.ObjectId.isValid(val), { message: 'Invalid ID format' });

/**
 * Centralized Express error handler (TSK-406 / SEC-01).
 */
function errorHandler(err, _req, res, _next) {
  if (err && err.code === 11000) {
    return res.status(409).json({
      error: 'Conflict: duplicate resource or active shift already exists',
    });
  }

  if (err && err.name === 'CastError') {
    return res.status(400).json({ error: 'Invalid identifier format' });
  }

  const status = err.statusCode || 500;
  const message = status >= 500 ? 'Internal server error' : err.message;
  return res.status(status).json({ error: message });
}

module.exports = {
  sanitizeInputs,
  validate,
  objectIdSchema,
  errorHandler,
};
