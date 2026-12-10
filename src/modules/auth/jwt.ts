import jwt, { type SignOptions } from 'jsonwebtoken';
import { env } from '../../config/env';
import { unauthorized } from '../../utils/AppError';

const OBJECT_ID = /^[0-9a-fA-F]{24}$/;

export function signToken(userId: string, tokenVersion = 0): string {
  return jwt.sign({ ver: tokenVersion }, env.JWT_SECRET, {
    subject: userId,
    algorithm: 'HS256',
    expiresIn: env.JWT_EXPIRES_IN as SignOptions['expiresIn'],
  });
}

export function verifyToken(token: string): { sub: string; ver: number } {
  try {
    const payload = jwt.verify(token, env.JWT_SECRET, { algorithms: ['HS256'] });
    if (typeof payload === 'string' || typeof payload.sub !== 'string' || !OBJECT_ID.test(payload.sub)) {
      throw new Error('bad payload');
    }
    return { sub: payload.sub, ver: typeof payload.ver === 'number' ? payload.ver : 0 };
  } catch {
    throw unauthorized('Invalid or expired token');
  }
}
