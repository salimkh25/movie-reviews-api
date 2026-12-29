import { Router, type RequestHandler } from 'express';
import { validate } from '../../middlewares/validate';
import { authenticate } from '../../middlewares/authenticate';
import { paginationSchema } from '../../utils/pagination';
import {
  changePasswordSchema,
  deleteAccountSchema,
  loginSchema,
  registerSchema,
  updateProfileSchema,
} from './auth.schemas';
import * as controller from './auth.controller';

/**
 * @openapi
 * /api/auth/register:
 *   post:
 *     tags: [Auth]
 *     summary: Register a new user (role is always "user")
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema: { $ref: '#/components/schemas/RegisterInput' }
 *     responses:
 *       201:
 *         description: Created
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/AuthResult' }
 *       400: { $ref: '#/components/responses/ValidationError' }
 *       409: { $ref: '#/components/responses/Conflict' }
 *       429: { $ref: '#/components/responses/TooManyRequests' }
 * /api/auth/login:
 *   post:
 *     tags: [Auth]
 *     summary: Log in and receive a JWT
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema: { $ref: '#/components/schemas/LoginInput' }
 *     responses:
 *       200:
 *         description: OK
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/AuthResult' }
 *       400: { $ref: '#/components/responses/ValidationError' }
 *       401: { $ref: '#/components/responses/Unauthorized' }
 *       429: { $ref: '#/components/responses/TooManyRequests' }
 * /api/auth/me:
 *   get:
 *     tags: [Auth]
 *     summary: The current user
 *     security: [{ bearerAuth: [] }]
 *     responses:
 *       200:
 *         description: OK
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/User' }
 *       401: { $ref: '#/components/responses/Unauthorized' }
 *   patch:
 *     tags: [Auth]
 *     summary: Change your username and/or email
 *     security: [{ bearerAuth: [] }]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             minProperties: 1
 *             additionalProperties: false
 *             properties:
 *               username: { type: string, minLength: 3, maxLength: 30, pattern: '^[a-zA-Z0-9_]+$', example: 'alice_2' }
 *               email: { type: string, format: 'email', maxLength: 254, example: 'alice2@example.com' }
 *     responses:
 *       200:
 *         description: OK
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/User' }
 *       400: { $ref: '#/components/responses/ValidationError' }
 *       401: { $ref: '#/components/responses/Unauthorized' }
 *       409: { $ref: '#/components/responses/Conflict' }
 *       429: { $ref: '#/components/responses/TooManyRequests' }
 *   delete:
 *     tags: [Auth]
 *     summary: Delete your own account and your reviews (not available to admins)
 *     security: [{ bearerAuth: [] }]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [password]
 *             additionalProperties: false
 *             properties: { password: { type: string, minLength: 1, maxLength: 72, example: 'password123' } }
 *     responses:
 *       204: { description: Deleted }
 *       400: { $ref: '#/components/responses/ValidationError' }
 *       401: { $ref: '#/components/responses/Unauthorized' }
 *       429: { $ref: '#/components/responses/TooManyRequests' }
 * /api/auth/me/password:
 *   patch:
 *     tags: [Auth]
 *     summary: Change your password (revokes all older tokens, returns a new one)
 *     security: [{ bearerAuth: [] }]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [currentPassword, newPassword]
 *             additionalProperties: false
 *             properties:
 *               currentPassword: { type: string, minLength: 1, maxLength: 72, example: 'password123' }
 *               newPassword: { type: string, minLength: 8, maxLength: 72, description: 'At most 72 bytes in UTF-8 (a Hebrew letter is 2 bytes)', example: 'a-better-password' }
 *     responses:
 *       200:
 *         description: OK
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/AuthResult' }
 *       400: { $ref: '#/components/responses/ValidationError' }
 *       401: { $ref: '#/components/responses/Unauthorized' }
 *       429: { $ref: '#/components/responses/TooManyRequests' }
 * /api/auth/me/reviews:
 *   get:
 *     tags: [Auth]
 *     summary: Your own reviews, newest first
 *     security: [{ bearerAuth: [] }]
 *     parameters:
 *       - $ref: '#/components/parameters/Page'
 *       - $ref: '#/components/parameters/Limit'
 *     responses:
 *       200:
 *         description: OK
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/PaginatedReviews' }
 *       400: { $ref: '#/components/responses/ValidationError' }
 *       401: { $ref: '#/components/responses/Unauthorized' }
 * /api/auth/logout:
 *   post:
 *     tags: [Auth]
 *     summary: Log out everywhere (revokes every token you hold)
 *     security: [{ bearerAuth: [] }]
 *     responses:
 *       204: { description: Logged out }
 *       401: { $ref: '#/components/responses/Unauthorized' }
 */
export function buildAuthRouter(authLimiter: RequestHandler): Router {
  const authRouter = Router();
  authRouter.post('/register', authLimiter, validate({ body: registerSchema }), controller.register);
  authRouter.post('/login', authLimiter, validate({ body: loginSchema }), controller.login);
  authRouter.get('/me', authenticate, controller.me);
  authRouter.patch('/me', authenticate, authLimiter, validate({ body: updateProfileSchema }), controller.updateProfile);
  authRouter.get('/me/reviews', authenticate, validate({ query: paginationSchema.strict() }), controller.myReviews);
  authRouter.delete(
    '/me',
    authenticate,
    authLimiter,
    validate({ body: deleteAccountSchema }),
    controller.deleteAccount,
  );
  authRouter.patch(
    '/me/password',
    authenticate,
    authLimiter,
    validate({ body: changePasswordSchema }),
    controller.changePassword,
  );
  authRouter.post('/logout', authenticate, controller.logout);
  return authRouter;
}
