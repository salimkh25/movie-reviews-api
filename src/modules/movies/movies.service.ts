import type { FilterQuery, SortOrder } from 'mongoose';
import type { AuthUser } from '../../types/express';
import { forbidden, notFound } from '../../utils/AppError';
import { canModify } from '../../utils/permissions';
import { escapeRegex } from '../../utils/escapeRegex';
import { toPaginated, type Paginated } from '../../utils/pagination';
import { deleteReviewsByMovie } from '../reviews/reviews.service';
import { Movie, toMovieDTO, type MovieDoc, type MovieDTO, type MovieFields } from './movie.model';
import { createMovieSchema, type CreateMovieInput, type MovieQuery, type UpdateMovieInput } from './movies.schemas';

async function findMovieOr404(id: string): Promise<MovieDoc> {
  const doc = await Movie.findById(id);
  if (!doc) throw notFound('Movie not found');
  return doc;
}

export async function createMovie(input: CreateMovieInput, actor: AuthUser): Promise<MovieDTO> {
  const data = createMovieSchema.parse(input);
  const doc = await Movie.create({ ...data, createdBy: actor.id });
  return toMovieDTO(doc);
}

export async function getMovieById(id: string): Promise<MovieDTO> {
  return toMovieDTO(await findMovieOr404(id));
}

export async function updateMovie(id: string, patch: UpdateMovieInput, actor: AuthUser): Promise<MovieDTO> {
  const doc = await findMovieOr404(id);
  if (!canModify(actor, doc.createdBy)) throw forbidden('Only the creator or an admin can edit this movie');
  doc.set(patch);
  await doc.save();
  return toMovieDTO(doc);
}

export async function deleteMovie(id: string, actor: AuthUser): Promise<void> {
  const doc = await findMovieOr404(id);
  if (!canModify(actor, doc.createdBy)) throw forbidden('Only the creator or an admin can delete this movie');
  await doc.deleteOne();
  await deleteReviewsByMovie(id);
}

const contains = (value: string) => ({ $regex: escapeRegex(value), $options: 'i' });

/**
 * Turns validated query params into a MongoDB filter. Kept pure and separate from listMovies
 * so v2 can add AI/semantic search next to it without touching routes or controllers.
 */
export function buildMovieFilter(q: MovieQuery): FilterQuery<MovieFields> {
  const filter: FilterQuery<MovieFields> = {};
  if (q.title) filter.title = contains(q.title);
  if (q.director) filter.director = contains(q.director);
  if (q.actor) filter.actors = contains(q.actor);
  if (q.genre) filter.genres = q.genre;
  if (q.year !== undefined) filter.releaseYear = q.year;
  if (q.minRating !== undefined) filter.averageRating = { $gte: q.minRating };
  return filter;
}

export async function listMovies(q: MovieQuery): Promise<Paginated<MovieDTO>> {
  const filter = buildMovieFilter(q);
  const field = q.sort.replace(/^-/, '');
  const direction: SortOrder = q.sort.startsWith('-') ? -1 : 1;
  const [docs, total] = await Promise.all([
    Movie.find(filter)
      .sort({ [field]: direction, _id: 1 }) // _id tie-breaker keeps pages stable
      .skip((q.page - 1) * q.limit)
      .limit(q.limit),
    Movie.countDocuments(filter),
  ]);
  return toPaginated(docs.map(toMovieDTO), total, q.page, q.limit);
}
