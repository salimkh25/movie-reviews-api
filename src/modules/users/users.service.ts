import type { AuthUser, Role } from '../../types/express';
import { badRequest, conflict, notFound } from '../../utils/AppError';
import { toPaginated, type Paginated, type Pagination } from '../../utils/pagination';
import { Review } from '../reviews/review.model';
import { recalculateMovieRating } from '../reviews/reviews.service';
import { registerSchema } from '../auth/auth.schemas';
import { hashPassword } from '../auth/password';
import { User, toPublicUser, type PublicUser } from './user.model';

export async function listUsers({ page, limit }: Pagination): Promise<Paginated<PublicUser>> {
  const [docs, total] = await Promise.all([
    User.find()
      .sort({ createdAt: 1, _id: 1 })
      .skip((page - 1) * limit)
      .limit(limit),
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
  const doc = await User.findByIdAndUpdate(targetId, { role }, { new: true, runValidators: true });
  if (!doc) throw notFound('User not found');
  return toPublicUser(doc);
}

export async function deleteUser(actor: AuthUser, targetId: string): Promise<void> {
  if (actor.id === targetId) throw badRequest('Admins cannot delete themselves');
  if (!(await removeUserAndReviews(targetId))) throw notFound('User not found');
}

/**
 * Deletes an account and its reviews, then fixes the affected movies' ratings.
 * The account goes first: its tokens stop working at once, so it can't post new reviews while
 * the cleanup runs, and a failed cleanup never leaves a live account with its reviews wiped.
 * A review is personal, so it goes with its author; movies are shared catalog content and stay.
 * Returns false if there was no such account (for example, another request deleted it first).
 */
export async function removeUserAndReviews(userId: string): Promise<boolean> {
  const { deletedCount } = await User.deleteOne({ _id: userId });
  if (deletedCount === 0) return false;
  const movieIds = await Review.distinct('movie', { user: userId });
  await Review.deleteMany({ user: userId });
  // One at a time, so deleting a very active reviewer doesn't flood the database.
  for (const id of movieIds) await recalculateMovieRating(String(id));
  return true;
}

/**
 * Used by `npm run seed:admin`: creates the admin, or promotes an existing account with that email.
 * The username and password are always set to the configured ones, so an account someone registered
 * with the admin email beforehand cannot become admin with the squatter's name or password.
 */
export async function ensureAdmin(input: {
  username: string;
  email: string;
  password: string;
}): Promise<'created' | 'promoted'> {
  const { username, email, password } = registerSchema.parse(input);
  const passwordHash = await hashPassword(password);
  const existing = await User.findOne({ email });
  const usernameOwner = await User.findOne({ username }).collation({ locale: 'en', strength: 2 });
  if (usernameOwner && usernameOwner.email !== email) {
    throw conflict(
      `The username "${username}" is already used by another account (${usernameOwner.email}); choose another ADMIN_USERNAME`,
    );
  }
  if (existing) {
    // New password AND new tokenVersion: whoever registered this email before can't keep using their tokens.
    existing.set({ username, role: 'admin', passwordHash, tokenVersion: existing.tokenVersion + 1 });
    await existing.save();
    return 'promoted';
  }
  await User.create({ username, email, passwordHash, role: 'admin' });
  return 'created';
}
