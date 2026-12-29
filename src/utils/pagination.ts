import { z, type ZodTypeAny } from 'zod';

/**
 * Wraps a coercing number schema for query strings: a blank value ("?minRating=") is rejected
 * instead of silently becoming 0 (Number('') === 0).
 */
export function fromQuery<T extends ZodTypeAny>(schema: T) {
  return z.preprocess((v) => (typeof v === 'string' && v.trim() === '' ? Number.NaN : v), schema);
}

/** Keeps the skip offset inside what MongoDB accepts; a larger page is a 400, not a server error. */
export const MAX_PAGE = 100_000;

export const paginationSchema = z.object({
  page: fromQuery(z.coerce.number().int().min(1).max(MAX_PAGE)).default(1),
  limit: fromQuery(z.coerce.number().int().min(1).max(100)).default(20),
});

export type Pagination = z.infer<typeof paginationSchema>;

export interface Paginated<T> {
  data: T[];
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export function toPaginated<T>(data: T[], total: number, page: number, limit: number): Paginated<T> {
  return { data, page, limit, total, totalPages: Math.ceil(total / limit) };
}
