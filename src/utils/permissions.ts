import type { Types } from 'mongoose';
import type { AuthUser } from '../types/express';

/** True when the actor owns the resource or is an admin. */
export function canModify(actor: AuthUser, ownerId: string | Types.ObjectId): boolean {
  return actor.role === 'admin' || actor.id === String(ownerId);
}
