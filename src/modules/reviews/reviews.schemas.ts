import { z } from 'zod';
import { objectIdParam } from '../../middlewares/validate';
import { paginationSchema } from '../../utils/pagination';

export const createReviewSchema = z
  .object({
    rating: z.number().int().min(1).max(10),
    text: z.string().trim().min(1).max(2000),
  })
  .strict();

export const updateReviewSchema = createReviewSchema
  .partial()
  .strict()
  .refine((v) => Object.keys(v).length > 0, { message: 'Provide at least one field to update' });

export const reviewIdParams = objectIdParam('id');
export const movieReviewsParams = objectIdParam('movieId');
export const listReviewsQuery = paginationSchema.strict();

export type CreateReviewInput = z.infer<typeof createReviewSchema>;
export type UpdateReviewInput = z.infer<typeof updateReviewSchema>;
