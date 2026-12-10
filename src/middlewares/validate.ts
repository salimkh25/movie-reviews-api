import type { RequestHandler } from 'express';
import mongoose from 'mongoose';
import { z, type ZodTypeAny } from 'zod';
import '../types/express';
import { invalidId } from '../utils/AppError';

const INVALID_ID = 'INVALID_ID';

export const objectId = z
  .string()
  .refine((v) => mongoose.isValidObjectId(v) && /^[0-9a-fA-F]{24}$/.test(v), {
    message: 'Must be a valid id',
    params: { code: INVALID_ID },
  });

/** Schema for a route param that must be a MongoDB ObjectId, e.g. objectIdParam('id'). */
export function objectIdParam(name: string) {
  return z.object({ [name]: objectId });
}

interface Schemas {
  body?: ZodTypeAny;
  query?: ZodTypeAny;
  params?: ZodTypeAny;
}

const isInvalidIdIssue = (issue: z.ZodIssue) =>
  issue.code === 'custom' && (issue as z.ZodCustomIssue).params?.code === INVALID_ID;

/**
 * Validates and parses request parts. Parsed values land on req.valid.*; req.body is also replaced.
 * Express 5 makes req.query read-only, so parsed query values are only available on req.valid.query.
 */
export function validate(schemas: Schemas): RequestHandler {
  return (req, _res, next) => {
    req.valid = req.valid ?? {};
    for (const part of ['params', 'query', 'body'] as const) {
      const schema = schemas[part];
      if (!schema) continue;
      const result = schema.safeParse(req[part] ?? {});
      if (!result.success) {
        if (part === 'params' && result.error.issues.some(isInvalidIdIssue)) {
          return next(invalidId());
        }
        return next(result.error);
      }
      req.valid[part] = result.data;
      if (part === 'body') req.body = result.data;
    }
    next();
  };
}
