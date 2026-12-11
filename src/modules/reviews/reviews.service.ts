import { Types } from 'mongoose';
import type { AuthUser } from '../../types/express';
import { conflict, forbidden, notFound } from '../../utils/AppError';
import { toPaginated, type Paginated, type Pagination } from '../../utils/pagination';
import { canModify } from '../../utils/permissions';
// Import the Movie model, not movies.service, so the two services never import each other.
import { Movie } from '../movies/movie.model';
import { Review, toReviewDTO, type ReviewDoc, type ReviewDTO } from './review.model';
import type { CreateReviewInput, UpdateReviewInput } from './reviews.schemas';

const AUTHOR_FIELDS = 'username';

/** Recomputes a movie's reviewCount/averageRating from its stored reviews (never incremented by hand). */
export async function recalculateMovieRating(
  movieId: string,
): Promise<{ reviewCount: number; averageRating: number | null }> {
  const [agg] = await Review.aggregate<{ count: number; avg: number }>([
    { $match: { movie: new Types.ObjectId(movieId) } },
    { $group: { _id: null, count: { $sum: 1 }, avg: { $avg: '$rating' } } },
  ]);
  const reviewCount = agg?.count ?? 0;
  const averageRating = agg ? Math.round(agg.avg * 10) / 10 : null;
  await Movie.updateOne({ _id: movieId }, { reviewCount, averageRating });
  return { reviewCount, averageRating };
}

async function assertMovieExists(movieId: string): Promise<void> {
  if (!(await Movie.exists({ _id: movieId }))) throw notFound('Movie not found');
}

async function findReviewOr404(id: string): Promise<ReviewDoc> {
  const doc = await Review.findById(id);
  if (!doc) throw notFound('Review not found');
  return doc;
}

async function present(doc: ReviewDoc): Promise<ReviewDTO> {
  await doc.populate('user', AUTHOR_FIELDS);
  return toReviewDTO(doc);
}

export async function createReview(movieId: string, input: CreateReviewInput, actor: AuthUser): Promise<ReviewDTO> {
  await assertMovieExists(movieId);
  let doc: ReviewDoc;
  try {
    doc = await Review.create({ movie: movieId, user: actor.id, rating: input.rating, text: input.text });
  } catch (err) {
    if ((err as { code?: number })?.code === 11000) throw conflict('You have already reviewed this movie');
    throw err;
  }
  await recalculateMovieRating(movieId);
  return present(doc);
}

export async function listReviewsForMovie(movieId: string, { page, limit }: Pagination): Promise<Paginated<ReviewDTO>> {
  await assertMovieExists(movieId);
  const filter = { movie: movieId };
  const [docs, total] = await Promise.all([
    Review.find(filter)
      .sort({ createdAt: -1, _id: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .populate('user', AUTHOR_FIELDS),
    Review.countDocuments(filter),
  ]);
  return toPaginated(docs.map(toReviewDTO), total, page, limit);
}

/** A user's own reviews, newest first. */
export async function listReviewsByUser(userId: string, { page, limit }: Pagination): Promise<Paginated<ReviewDTO>> {
  const filter = { user: userId };
  const [docs, total] = await Promise.all([
    Review.find(filter)
      .sort({ createdAt: -1, _id: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .populate('user', AUTHOR_FIELDS),
    Review.countDocuments(filter),
  ]);
  return toPaginated(docs.map(toReviewDTO), total, page, limit);
}

export async function getReviewById(id: string): Promise<ReviewDTO> {
  return present(await findReviewOr404(id));
}

/** Only the author may edit: an admin can remove a review but must not put words in someone's mouth. */
export async function updateReview(id: string, patch: UpdateReviewInput, actor: AuthUser): Promise<ReviewDTO> {
  const doc = await findReviewOr404(id);
  if (String(doc.user) !== actor.id) throw forbidden('Only the author can edit this review');
  doc.set(patch);
  await doc.save();
  if (patch.rating !== undefined) await recalculateMovieRating(String(doc.movie));
  return present(doc);
}

export async function deleteReview(id: string, actor: AuthUser): Promise<void> {
  const doc = await findReviewOr404(id);
  if (!canModify(actor, doc.user)) throw forbidden('Only the author or an admin can delete this review');
  await doc.deleteOne();
  await recalculateMovieRating(String(doc.movie));
}

export async function deleteReviewsByMovie(movieId: string): Promise<void> {
  await Review.deleteMany({ movie: movieId });
}
