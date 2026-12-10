import { Router } from 'express';
import { authenticate } from '../../middlewares/authenticate';
import { validate } from '../../middlewares/validate';
import { createMovieSchema, movieIdParams, movieQuerySchema, updateMovieSchema } from './movies.schemas';
import * as controller from './movies.controller';
import { movieReviewsRouter } from '../reviews/reviews.routes';

export const movieRouter = Router();

movieRouter.get('/', validate({ query: movieQuerySchema }), controller.list);
movieRouter.post('/', authenticate, validate({ body: createMovieSchema }), controller.create);
movieRouter.get('/:id', validate({ params: movieIdParams }), controller.getOne);
movieRouter.patch('/:id', authenticate, validate({ params: movieIdParams, body: updateMovieSchema }), controller.update);
movieRouter.delete('/:id', authenticate, validate({ params: movieIdParams }), controller.remove);

movieRouter.use('/:movieId/reviews', movieReviewsRouter);
