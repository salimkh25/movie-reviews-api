import { Router } from 'express';
import { authenticate } from '../../middlewares/authenticate';
import { validate } from '../../middlewares/validate';
import {
  createReviewSchema,
  listReviewsQuery,
  movieReviewsParams,
  reviewIdParams,
  updateReviewSchema,
} from './reviews.schemas';
import * as controller from './reviews.controller';

/** Mounted at /api/movies/:movieId/reviews */
export const movieReviewsRouter = Router({ mergeParams: true });

movieReviewsRouter.get('/', validate({ params: movieReviewsParams, query: listReviewsQuery }), controller.listForMovie);
movieReviewsRouter.post('/', authenticate, validate({ params: movieReviewsParams, body: createReviewSchema }), controller.create);

/** Mounted at /api/reviews */
export const reviewsRouter = Router();

reviewsRouter.get('/:id', validate({ params: reviewIdParams }), controller.getOne);
reviewsRouter.patch('/:id', authenticate, validate({ params: reviewIdParams, body: updateReviewSchema }), controller.update);
reviewsRouter.delete('/:id', authenticate, validate({ params: reviewIdParams }), controller.remove);
