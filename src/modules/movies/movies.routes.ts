import { Router } from 'express';
import { authenticate } from '../../middlewares/authenticate';
import { validate } from '../../middlewares/validate';
import { createMovieSchema, movieIdParams, movieQuerySchema, updateMovieSchema } from './movies.schemas';
import * as controller from './movies.controller';
import { movieReviewsRouter } from '../reviews/reviews.routes';

export const movieRouter = Router();

/**
 * @openapi
 * /api/movies:
 *   get:
 *     tags: [Movies]
 *     summary: Search and list movies (public)
 *     description: Text filters are case-insensitive substrings. Blank or out-of-range values return 400.
 *     parameters:
 *       - { name: title, in: query, description: 'Case-insensitive substring', schema: { type: string, minLength: 1, maxLength: 200 } }
 *       - { name: genre, in: query, schema: { $ref: '#/components/schemas/Genre' } }
 *       - { name: director, in: query, description: 'Case-insensitive substring', schema: { type: string, minLength: 1, maxLength: 100 } }
 *       - { name: actor, in: query, description: 'Case-insensitive substring of any actor', schema: { type: string, minLength: 1, maxLength: 100 } }
 *       - { name: year, in: query, description: 'Exact release year (cannot be combined with yearFrom/yearTo)', schema: { type: integer, minimum: 1888, maximum: 9999 } }
 *       - { name: yearFrom, in: query, description: 'Released in or after this year', schema: { type: integer, minimum: 1888, maximum: 9999 } }
 *       - { name: yearTo, in: query, description: 'Released in or before this year', schema: { type: integer, minimum: 1888, maximum: 9999 } }
 *       - { name: minRating, in: query, description: 'Average rating at least this. Any value, even 0, leaves out movies without reviews', schema: { type: number, minimum: 0, maximum: 10 } }
 *       - { name: sort, in: query, description: 'Movies without reviews always come last when sorting by rating', schema: { $ref: '#/components/schemas/MovieSort' } }
 *       - $ref: '#/components/parameters/Page'
 *       - $ref: '#/components/parameters/Limit'
 *     responses:
 *       200:
 *         description: OK
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/PaginatedMovies' }
 *       400: { $ref: '#/components/responses/ValidationError' }
 *   post:
 *     tags: [Movies]
 *     summary: Add a movie (any logged-in user; you become its creator)
 *     security: [{ bearerAuth: [] }]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema: { $ref: '#/components/schemas/MovieInput' }
 *     responses:
 *       201:
 *         description: Created
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/Movie' }
 *       400: { $ref: '#/components/responses/ValidationError' }
 *       401: { $ref: '#/components/responses/Unauthorized' }
 *       409: { $ref: '#/components/responses/Conflict' }
 * /api/movies/{id}:
 *   get:
 *     tags: [Movies]
 *     summary: Movie details, including reviewCount and averageRating (public)
 *     parameters: [{ $ref: '#/components/parameters/IdPath' }]
 *     responses:
 *       200:
 *         description: OK
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/Movie' }
 *       400: { $ref: '#/components/responses/ValidationError' }
 *       404: { $ref: '#/components/responses/NotFound' }
 *   patch:
 *     tags: [Movies]
 *     summary: Edit a movie (creator or admin)
 *     security: [{ bearerAuth: [] }]
 *     parameters: [{ $ref: '#/components/parameters/IdPath' }]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema: { $ref: '#/components/schemas/MovieUpdate' }
 *     responses:
 *       200:
 *         description: OK
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/Movie' }
 *       400: { $ref: '#/components/responses/ValidationError' }
 *       401: { $ref: '#/components/responses/Unauthorized' }
 *       403: { $ref: '#/components/responses/Forbidden' }
 *       404: { $ref: '#/components/responses/NotFound' }
 *       409: { $ref: '#/components/responses/Conflict' }
 *   delete:
 *     tags: [Movies]
 *     summary: Delete a movie and all its reviews (creator or admin)
 *     security: [{ bearerAuth: [] }]
 *     parameters: [{ $ref: '#/components/parameters/IdPath' }]
 *     responses:
 *       204: { description: Deleted }
 *       400: { $ref: '#/components/responses/ValidationError' }
 *       401: { $ref: '#/components/responses/Unauthorized' }
 *       403: { $ref: '#/components/responses/Forbidden' }
 *       404: { $ref: '#/components/responses/NotFound' }
 */
movieRouter.get('/', validate({ query: movieQuerySchema }), controller.list);
movieRouter.post('/', authenticate, validate({ body: createMovieSchema }), controller.create);
movieRouter.get('/:id', validate({ params: movieIdParams }), controller.getOne);
movieRouter.patch(
  '/:id',
  authenticate,
  validate({ params: movieIdParams, body: updateMovieSchema }),
  controller.update,
);
movieRouter.delete('/:id', authenticate, validate({ params: movieIdParams }), controller.remove);

movieRouter.use('/:movieId/reviews', movieReviewsRouter);
