import { z } from 'zod';
import { objectIdParam } from '../../middlewares/validate';
import { GENRES } from './genres';

const MIN_YEAR = 1888; // the first surviving motion picture
const maxYear = () => new Date().getFullYear() + 5;

export const createMovieSchema = z
  .object({
    title: z.string().trim().min(1).max(200),
    releaseYear: z
      .number()
      .int()
      .min(MIN_YEAR)
      .refine((y) => y <= maxYear(), { message: `Must be at most ${maxYear()}` }),
    genres: z.array(z.enum(GENRES)).min(1).max(5),
    director: z.string().trim().min(1).max(100),
    actors: z.array(z.string().trim().min(1).max(100)).max(50).default([]),
    description: z.string().trim().max(2000).default(''),
  })
  .strict();

export const updateMovieSchema = createMovieSchema
  .partial()
  .strict()
  .refine((v) => Object.keys(v).length > 0, { message: 'Provide at least one field to update' });

export type CreateMovieInput = z.input<typeof createMovieSchema>;
export type UpdateMovieInput = z.infer<typeof updateMovieSchema>;

export const movieIdParams = objectIdParam('id');
