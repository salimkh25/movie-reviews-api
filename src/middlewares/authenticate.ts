import type { NextFunction, Request, Response } from 'express';
import '../types/express';
import { verifyToken } from '../modules/auth/jwt';
import { User } from '../modules/users/user.model';
import { unauthorized } from '../utils/AppError';

/**
 * Requires `Authorization: Bearer <jwt>`. The user is re-loaded from the database on every request,
 * so deleted users are locked out and role changes apply immediately.
 */
export async function authenticate(req: Request, _res: Response, next: NextFunction): Promise<void> {
  try {
    const header = req.headers.authorization ?? '';
    const [scheme, token] = header.split(' ');
    if (scheme !== 'Bearer' || !token) throw unauthorized();

    const { sub } = verifyToken(token);
    const user = await User.findById(sub).lean();
    if (!user) throw unauthorized('User no longer exists');

    req.user = { id: String(user._id), role: user.role, username: user.username };
    next();
  } catch (err) {
    next(err);
  }
}
