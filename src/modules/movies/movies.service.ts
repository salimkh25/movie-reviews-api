import type { AuthUser } from '../../types/express';
import { forbidden, notFound } from '../../utils/AppError';
import { canModify } from '../../utils/permissions';
import { Movie, toMovieDTO, type MovieDoc, type MovieDTO } from './movie.model';
import { createMovieSchema, type CreateMovieInput, type UpdateMovieInput } from './movies.schemas';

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
}
