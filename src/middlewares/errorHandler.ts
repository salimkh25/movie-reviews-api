import { env } from '../config/env';
import type { ErrorRequestHandler } from 'express';
import mongoose from 'mongoose';
import { ZodError } from 'zod';
import { AppError } from '../utils/AppError';

/** The fields we read from errors thrown by Mongo, body-parser and friends. */
interface ErrorLike {
  code?: unknown;
  keyValue?: Record<string, unknown>;
  keyPattern?: Record<string, unknown>;
  type?: string;
  status?: number;
  expose?: boolean;
  message?: string;
}

function toAppError(err: unknown): AppError {
  if (err instanceof AppError) return err;
  if (err instanceof ZodError) {
    const details = err.issues.map((i) => ({ path: i.path.join('.'), message: i.message }));
    return new AppError(400, 'VALIDATION_ERROR', 'Request validation failed', details);
  }
  if (err instanceof mongoose.Error.CastError) return new AppError(400, 'INVALID_ID', 'Invalid id');
  if (err instanceof mongoose.Error.ValidationError) {
    const details = Object.values(err.errors).map((e) => ({ path: e.path, message: e.message }));
    return new AppError(400, 'VALIDATION_ERROR', 'Request validation failed', details);
  }
  const e = (err ?? {}) as ErrorLike;
  if (e.code === 11000) {
    const field = Object.keys(e.keyValue ?? e.keyPattern ?? {}).join(', ') || 'value';
    return new AppError(409, 'CONFLICT', `A record with this ${field} already exists`);
  }
  if (e.type === 'entity.parse.failed') return new AppError(400, 'VALIDATION_ERROR', 'Malformed JSON body');
  if (e.type === 'entity.too.large') return new AppError(413, 'PAYLOAD_TOO_LARGE', 'Request body too large');
  // Other client errors raised by body parsing (e.g. 415 unsupported encoding) keep their 4xx status.
  if (e.expose && e.status && e.status >= 400 && e.status < 500) {
    return new AppError(e.status, 'VALIDATION_ERROR', e.message ?? 'Bad request');
  }
  return new AppError(500, 'INTERNAL_ERROR', 'Something went wrong');
}

export const errorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
  const appErr = toAppError(err);
  if (appErr.status === 500 && env.NODE_ENV !== 'test') console.error(err);
  const body: { code: string; message: string; details?: unknown } = { code: appErr.code, message: appErr.message };
  if (appErr.details !== undefined) body.details = appErr.details;
  res.status(appErr.status).json({ error: body });
};
