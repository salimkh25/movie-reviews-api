import type { NextFunction, Request, Response } from 'express';
import '../types/express';
import { verifyToken } from '../modules/auth/jwt';
import { User } from '../modules/users/user.model';
import { unauthorized } from '../utils/AppError';

/**
 * Requires `Authorization: Bearer <jwt>`. The user is re-loaded from the database on every request,
 * so deleted users are locked out, role changes apply immediately, and logout/password changes
 * revoke older tokens (via tokenVersion).
 */
export async function authenticate(req: Request, _res: Response, next: NextFunction): Promise<void> {
  try {
    // Exactly "Bearer <token>"; the scheme is case-insensitive (RFC 9110), nothing may follow the token.
    const match = /^Bearer +(\S+)$/i.exec((req.headers.authorization ?? '').trim());
    if (!match) throw unauthorized();

    const { sub, ver } = verifyToken(match[1]);
    const user = await User.findById(sub).lean();
    if (!user) throw unauthorized('User no longer exists');
    if ((user.tokenVersion ?? 0) !== ver) throw unauthorized('Token has been revoked, please log in again');

    req.user = { id: String(user._id), role: user.role, username: user.username };
    next();
  } catch (err) {
    next(err);
  }
}
