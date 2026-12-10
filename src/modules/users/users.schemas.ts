import { z } from 'zod';
import { objectIdParam } from '../../middlewares/validate';
import { paginationSchema } from '../../utils/pagination';
import { ROLES } from './user.model';

export const userIdParams = objectIdParam('id');
export const listUsersQuery = paginationSchema.strict();
export const updateRoleSchema = z.object({ role: z.enum(ROLES) }).strict();
