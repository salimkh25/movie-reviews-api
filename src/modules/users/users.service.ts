import type { AuthUser, Role } from '../../types/express';
import { badRequest, notFound } from '../../utils/AppError';
import { toPaginated, type Paginated, type Pagination } from '../../utils/pagination';
import { Review } from '../reviews/review.model';
import { recalculateMovieRating } from '../reviews/reviews.service';
import { hashPassword } from '../auth/password';
import { User, toPublicUser, type PublicUser } from './user.model';

export async function listUsers({ page, limit }: Pagination): Promise<Paginated<PublicUser>> {
  const [docs, total] = await Promise.all([
    User.find().sort({ createdAt: 1, _id: 1 }).skip((page - 1) * limit).limit(limit),
    User.countDocuments(),
  ]);
  return toPaginated(docs.map(toPublicUser), total, page, limit);
}

export async function getUserById(id: string): Promise<PublicUser> {
  const doc = await User.findById(id);
  if (!doc) throw notFound('User not found');
  return toPublicUser(doc);
}

export async function updateUserRole(actor: AuthUser, targetId: string, role: Role): Promise<PublicUser> {
  if (actor.id === targetId) throw badRequest('Admins cannot change their own role');
  const doc = await User.findByIdAndUpdate(targetId, { role }, { new: true });
  if (!doc) throw notFound('User not found');
  return toPublicUser(doc);
}

export async function deleteUser(actor: AuthUser, targetId: string): Promise<void> {
  if (actor.id === targetId) throw badRequest('Admins cannot delete themselves');
  if (!(await User.exists({ _id: targetId }))) throw notFound('User not found');

  // Delete the account first: its tokens stop working at once, so it can't post new reviews while
  // the cleanup runs, and a failed cleanup never leaves a live account with its reviews wiped.
  // A review is personal, so it goes with its author; movies are shared catalog content and stay.
  await User.deleteOne({ _id: targetId });
  const movieIds = await Review.distinct('movie', { user: targetId });
  await Review.deleteMany({ user: targetId });
  await Promise.all(movieIds.map((id) => recalculateMovieRating(String(id))));
}

/**
 * Used by `npm run seed:admin`: creates the admin, or promotes an existing account with that email.
 * The password is always reset to the configured one, so an account someone registered
 * with the admin email beforehand cannot become admin with the squatter's password.
 */
export async function ensureAdmin(input: { username: string; email: string; password: string }): Promise<'created' | 'promoted'> {
  const email = input.email.toLowerCase();
  const passwordHash = await hashPassword(input.password);
  const existing = await User.findOne({ email });
  if (existing) {
    existing.set({ role: 'admin', passwordHash });
    await existing.save();
    return 'promoted';
  }
  await User.create({ username: input.username, email, passwordHash, role: 'admin' });
  return 'created';
}
