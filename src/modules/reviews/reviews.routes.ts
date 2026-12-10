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

/**
 * @openapi
 * /api/movies/{movieId}/reviews:
 *   get:
 *     tags: [Reviews]
 *     summary: List a movie's reviews, newest first (public)
 *     parameters:
 *       - $ref: '#/components/parameters/MovieIdPath'
 *       - $ref: '#/components/parameters/Page'
 *       - $ref: '#/components/parameters/Limit'
 *     responses:
 *       200:
 *         description: OK
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/PaginatedReviews' }
 *       400: { $ref: '#/components/responses/ValidationError' }
 *       404: { $ref: '#/components/responses/NotFound' }
 *   post:
 *     tags: [Reviews]
 *     summary: Review a movie (logged-in user, one review per movie)
 *     security: [{ bearerAuth: [] }]
 *     parameters: [{ $ref: '#/components/parameters/MovieIdPath' }]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema: { $ref: '#/components/schemas/ReviewInput' }
 *     responses:
 *       201:
 *         description: Created
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/Review' }
 *       400: { $ref: '#/components/responses/ValidationError' }
 *       401: { $ref: '#/components/responses/Unauthorized' }
 *       404: { $ref: '#/components/responses/NotFound' }
 *       409: { $ref: '#/components/responses/Conflict' }
 * /api/reviews/{id}:
 *   get:
 *     tags: [Reviews]
 *     summary: Get a review (public)
 *     parameters: [{ $ref: '#/components/parameters/IdPath' }]
 *     responses:
 *       200:
 *         description: OK
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/Review' }
 *       400: { $ref: '#/components/responses/ValidationError' }
 *       404: { $ref: '#/components/responses/NotFound' }
 *   patch:
 *     tags: [Reviews]
 *     summary: Edit your review (author only)
 *     security: [{ bearerAuth: [] }]
 *     parameters: [{ $ref: '#/components/parameters/IdPath' }]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema: { $ref: '#/components/schemas/ReviewUpdate' }
 *     responses:
 *       200:
 *         description: OK
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/Review' }
 *       400: { $ref: '#/components/responses/ValidationError' }
 *       401: { $ref: '#/components/responses/Unauthorized' }
 *       403: { $ref: '#/components/responses/Forbidden' }
 *       404: { $ref: '#/components/responses/NotFound' }
 *   delete:
 *     tags: [Reviews]
 *     summary: Delete a review (author or admin)
 *     security: [{ bearerAuth: [] }]
 *     parameters: [{ $ref: '#/components/parameters/IdPath' }]
 *     responses:
 *       204: { description: Deleted }
 *       400: { $ref: '#/components/responses/ValidationError' }
 *       401: { $ref: '#/components/responses/Unauthorized' }
 *       403: { $ref: '#/components/responses/Forbidden' }
 *       404: { $ref: '#/components/responses/NotFound' }
 */
/** Mounted at /api/movies/:movieId/reviews */
export const movieReviewsRouter = Router({ mergeParams: true });

movieReviewsRouter.get('/', validate({ params: movieReviewsParams, query: listReviewsQuery }), controller.listForMovie);
movieReviewsRouter.post(
  '/',
  authenticate,
  validate({ params: movieReviewsParams, body: createReviewSchema }),
  controller.create,
);

/** Mounted at /api/reviews */
export const reviewsRouter = Router();

reviewsRouter.get('/:id', validate({ params: reviewIdParams }), controller.getOne);
reviewsRouter.patch(
  '/:id',
  authenticate,
  validate({ params: reviewIdParams, body: updateReviewSchema }),
  controller.update,
);
reviewsRouter.delete('/:id', authenticate, validate({ params: reviewIdParams }), controller.remove);
