import mongoose from 'mongoose';
import multer from 'multer';
import { ZodError } from 'zod';
import { AppError } from '../utils/AppError.js';
import { isProduction } from '../config/env.js';
import { MAX_PHOTO_MB } from '../constants.js';

function uploadErrorMessage(err) {
  if (err.code === 'LIMIT_FILE_SIZE') return `The photo must be ${MAX_PHOTO_MB} MB or smaller`;
  if (err.code === 'LIMIT_UNEXPECTED_FILE' || err.code === 'LIMIT_FILE_COUNT') {
    return 'Send one photo, in the "photo" field';
  }
  return err.message;
}

export function notFound(req, _res, next) {
  next(new AppError(404, `Route not found: ${req.method} ${req.originalUrl}`));
}

// Every error in the app ends up here and leaves as JSON: { message, errors? }
// eslint-disable-next-line no-unused-vars
export function errorHandler(err, _req, res, _next) {
  // Request body failed Zod validation
  if (err instanceof ZodError) {
    return res.status(400).json({
      message: 'Please fix the highlighted fields',
      errors: err.issues.map((i) => ({ field: i.path.join('.'), message: i.message })),
    });
  }

  // Mongoose schema validation
  if (err instanceof mongoose.Error.ValidationError) {
    return res.status(400).json({
      message: 'Please fix the highlighted fields',
      errors: Object.values(err.errors).map((e) => ({ field: e.path, message: e.message })),
    });
  }

  // Malformed ObjectId in a URL, e.g. /api/issues/not-an-id
  if (err instanceof mongoose.Error.CastError) {
    return res.status(400).json({ message: `Invalid ${err.path}` });
  }

  // Unique index violation (e.g. email already registered)
  if (err?.code === 11000) {
    const fields = Object.keys(err.keyValue ?? {}).join(', ') || 'value';
    return res.status(409).json({ message: `That ${fields} is already in use` });
  }

  // Photo upload problems (too big, wrong field name, too many files)
  if (err instanceof multer.MulterError) {
    const message = uploadErrorMessage(err);
    return res
      .status(err.code === 'LIMIT_FILE_SIZE' ? 413 : 400)
      .json({ message, errors: [{ field: 'photo', message }] });
  }

  // Body was not valid JSON
  if (err?.type === 'entity.parse.failed') {
    return res.status(400).json({ message: 'Request body is not valid JSON' });
  }

  // Body bigger than express.json's 1 MB limit
  if (err?.type === 'entity.too.large') {
    return res.status(413).json({ message: 'The request is too large' });
  }

  // Our own AppErrors are expected answers (a 503 when the AI is down, say), so only
  // anything else, a real bug, gets its stack trace printed.
  const status = err instanceof AppError ? err.statusCode : 500;
  if (!(err instanceof AppError)) console.error(err);

  res.status(status).json({
    message: status >= 500 && isProduction ? 'Something went wrong' : err.message,
    ...(err.details && { errors: err.details }),
  });
}
