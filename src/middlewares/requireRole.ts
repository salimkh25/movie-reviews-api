import type { RequestHandler } from 'express';
import type { Role } from '../types/express';
import { forbidden, unauthorized } from '../utils/AppError';

/** Use after `authenticate`. */
export function requireRole(...roles: Role[]): RequestHandler {
  return (req, _res, next) => {
    if (!req.user) return next(unauthorized());
    if (!roles.includes(req.user.role)) return next(forbidden());
    next();
  };
}
