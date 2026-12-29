import { z } from 'zod';
import { objectIdParam } from '../../middlewares/validate';
import { fromQuery, paginationSchema } from '../../utils/pagination';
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
      .refine(
        (y) => y <= maxYear(),
        () => ({ message: `Must be at most ${maxYear()}` }),
      ),
    genres: z
      .array(z.enum(GENRES))
      .min(1)
      .max(5)
      .refine((g) => new Set(g).size === g.length, 'Genres must not repeat'),
    director: z.string().trim().min(1).max(100),
    actors: z
      .array(z.string().trim().min(1).max(100))
      .max(50)
      .refine((a) => new Set(a).size === a.length, 'Actors must not repeat')
      .default([]),
    description: z.string().trim().max(2000).default(''),
  })
  .strict();

export const updateMovieSchema = createMovieSchema
  .partial()
  .strict()
  .refine((v) => Object.keys(v).length > 0, { message: 'Provide at least one field to update' });

export type CreateMovieInput = z.infer<typeof createMovieSchema>;
export type UpdateMovieInput = z.infer<typeof updateMovieSchema>;

export const movieIdParams = objectIdParam('id');

export const MOVIE_SORTS = [
  'title',
  '-title',
  'releaseYear',
  '-releaseYear',
  'averageRating',
  '-averageRating',
  'reviewCount',
  '-reviewCount',
  'createdAt',
  '-createdAt',
] as const;

export const movieQuerySchema = paginationSchema
  .extend({
    title: z.string().trim().min(1).max(200).optional(),
    genre: z.enum(GENRES).optional(),
    director: z.string().trim().min(1).max(100).optional(),
    actor: z.string().trim().min(1).max(100).optional(),
    year: fromQuery(z.coerce.number().int().min(MIN_YEAR).max(9999)).optional(),
    yearFrom: fromQuery(z.coerce.number().int().min(MIN_YEAR).max(9999)).optional(),
    yearTo: fromQuery(z.coerce.number().int().min(MIN_YEAR).max(9999)).optional(),
    minRating: fromQuery(z.coerce.number().min(0).max(10)).optional(),
    sort: z.enum(MOVIE_SORTS).default('-createdAt'),
  })
  .strict()
  .refine((q) => q.year === undefined || (q.yearFrom === undefined && q.yearTo === undefined), {
    message: 'Use either year or yearFrom/yearTo, not both',
    path: ['year'],
  })
  .refine((q) => q.yearFrom === undefined || q.yearTo === undefined || q.yearFrom <= q.yearTo, {
    message: 'yearFrom must not be after yearTo',
    path: ['yearFrom'],
  });

export type MovieQuery = z.infer<typeof movieQuerySchema>;
export type MovieSort = (typeof MOVIE_SORTS)[number];
