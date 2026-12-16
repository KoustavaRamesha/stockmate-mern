import mongoose from 'mongoose';
import { ZodError } from 'zod';
import { AppError } from '../utils/AppError.js';
import { env } from '../config/env.js';

export function notFound(req, _res, next) {
  next(new AppError(404, `Route not found: ${req.method} ${req.originalUrl}`));
}

/**
 * One error handler for the whole API. Every error response has the same shape:
 *   { "error": { "message": "...", "fields": { "field": "why it is wrong" } } }
 * "fields" is only present when specific fields are invalid.
 */
export function errorHandler(err, _req, res, _next) {
  // Errors we throw on purpose (bad input, not found, not logged in, ...)
  if (err instanceof AppError) {
    return res.status(err.statusCode).json({
      error: { message: err.message, ...(err.fields ? { fields: err.fields } : {}) },
    });
  }

  // A Zod error that was not caught by the validate middleware
  if (err instanceof ZodError) {
    const fields = {};
    for (const issue of err.issues) {
      const key = issue.path.join('.') || '_form';
      if (!fields[key]) fields[key] = issue.message;
    }
    return res.status(400).json({
      error: { message: err.issues[0]?.message || 'Some fields are invalid.', fields },
    });
  }

  // Body is not valid JSON (from express.json)
  if (err?.type === 'entity.parse.failed' || (err instanceof SyntaxError && err.status === 400)) {
    return res.status(400).json({ error: { message: 'Request body is not valid JSON.' } });
  }

  // Body is too large
  if (err?.type === 'entity.too.large') {
    return res.status(413).json({ error: { message: 'Request body is too large.' } });
  }

  // Mongoose could not convert a value (for example an invalid id somewhere)
  if (err instanceof mongoose.Error.CastError) {
    return res.status(400).json({
      error: { message: `Invalid value for ${err.path}.`, fields: { [err.path]: 'Invalid value.' } },
    });
  }

  // Mongoose schema validation failed (a second line of defence after Zod)
  if (err instanceof mongoose.Error.ValidationError) {
    const fields = {};
    for (const [key, issue] of Object.entries(err.errors)) {
      fields[key] = issue.message;
    }
    return res.status(400).json({
      error: { message: 'Some fields are invalid.', fields },
    });
  }

  // Unique index violation, for example a duplicate email or SKU
  if (err?.code === 11000) {
    return res.status(409).json({
      error: { message: 'That value is already in use. Please use a different one.' },
    });
  }

  // Anything else is a bug. Log it, but do not leak details to the client.
  console.error('Unexpected error:', err);
  return res.status(500).json({
    error: {
      message: 'Something went wrong on the server. Please try again.',
      ...(env.nodeEnv === 'development' ? { debug: err.message } : {}),
    },
  });
}
