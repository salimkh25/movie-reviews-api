import { Router } from 'express';
import { authenticate } from '../../middlewares/authenticate';
import { requireRole } from '../../middlewares/requireRole';
import { validate } from '../../middlewares/validate';
import { listUsersQuery, updateRoleSchema, userIdParams } from './users.schemas';
import * as controller from './users.controller';

export const usersRouter = Router();

usersRouter.use(authenticate, requireRole('admin'));

usersRouter.get('/', validate({ query: listUsersQuery }), controller.list);
usersRouter.get('/:id', validate({ params: userIdParams }), controller.getOne);
usersRouter.patch('/:id/role', validate({ params: userIdParams, body: updateRoleSchema }), controller.updateRole);
usersRouter.delete('/:id', validate({ params: userIdParams }), controller.remove);
