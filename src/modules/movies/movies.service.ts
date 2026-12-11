import type { FilterQuery, PipelineStage } from 'mongoose';
import type { AuthUser } from '../../types/express';
import { forbidden, notFound } from '../../utils/AppError';
import { canModify } from '../../utils/permissions';
import { escapeRegex } from '../../utils/escapeRegex';
import { toPaginated, type Paginated } from '../../utils/pagination';
import { deleteReviewsByMovie } from '../reviews/reviews.service';
import { Movie, toMovieDTO, type MovieDoc, type MovieDTO, type MovieFields } from './movie.model';
import type { CreateMovieInput, MovieQuery, MovieSort, UpdateMovieInput } from './movies.schemas';

async function findMovieOr404(id: string): Promise<MovieDoc> {
  const doc = await Movie.findById(id);
  if (!doc) throw notFound('Movie not found');
  return doc;
}

export async function createMovie(input: CreateMovieInput, actor: AuthUser): Promise<MovieDTO> {
  const doc = await Movie.create({ ...input, createdBy: actor.id });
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
  if (q.yearFrom !== undefined || q.yearTo !== undefined) {
    filter.releaseYear = {
      ...(q.yearFrom !== undefined && { $gte: q.yearFrom }),
      ...(q.yearTo !== undefined && { $lte: q.yearTo }),
    };
  }
  if (q.minRating !== undefined) filter.averageRating = { $gte: q.minRating };
  return filter;
}

/**
 * The $sort part of the movie list pipeline. Plain fields are sorted directly, so MongoDB can use their
 * index. Only the rating sort needs a helper field, to keep movies without reviews last in both directions.
 * Every sort ends in a unique key, which keeps pages stable.
 */
export function buildMovieSortStages(sort: MovieSort): PipelineStage[] {
  const field = sort.replace(/^-/, '');
  const direction: 1 | -1 = sort.startsWith('-') ? -1 : 1;
  // title + releaseYear is unique, so it needs no tie-breaker and matches the unique title index.
  if (field === 'title') return [{ $sort: { title: direction, releaseYear: direction } }];
  // The tie-breaker follows the sort direction, so one { field: 1, _id: 1 } index serves both directions.
  if (field !== 'averageRating') return [{ $sort: { [field]: direction, _id: direction } }];
  return [
    { $addFields: { unrated: { $cond: [{ $gt: ['$reviewCount', 0] }, 0, 1] } } },
    { $sort: { unrated: 1, averageRating: direction, _id: 1 } },
  ];
}

// Same collation as the unique title index: "apple" sorts before "Zebra", and that index serves the sort.
const TITLE_COLLATION = { locale: 'en', strength: 2 } as const;

export async function listMovies(q: MovieQuery): Promise<Paginated<MovieDTO>> {
  const filter = buildMovieFilter(q);
  const pipeline = Movie.aggregate([
    { $match: filter },
    ...buildMovieSortStages(q.sort),
    { $skip: (q.page - 1) * q.limit },
    { $limit: q.limit },
    { $project: { unrated: 0 } },
  ]);
  if (q.sort.replace(/^-/, '') === 'title') pipeline.collation(TITLE_COLLATION);
  const [docs, total] = await Promise.all([pipeline.exec(), Movie.countDocuments(filter)]);
  return toPaginated(
    docs.map((d) => toMovieDTO(Movie.hydrate(d))),
    total,
    q.page,
    q.limit,
  );
}
