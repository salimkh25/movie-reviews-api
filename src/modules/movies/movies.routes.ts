import { Router } from 'express';
import { authenticate } from '../../middlewares/authenticate';
import { validate } from '../../middlewares/validate';
import { createMovieSchema, movieIdParams, updateMovieSchema } from './movies.schemas';
import * as controller from './movies.controller';

export const movieRouter = Router();

movieRouter.post('/', authenticate, validate({ body: createMovieSchema }), controller.create);
movieRouter.get('/:id', validate({ params: movieIdParams }), controller.getOne);
movieRouter.patch('/:id', authenticate, validate({ params: movieIdParams, body: updateMovieSchema }), controller.update);
movieRouter.delete('/:id', authenticate, validate({ params: movieIdParams }), controller.remove);
