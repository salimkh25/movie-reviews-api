import express from 'express';
import helmet from 'helmet';
import mongoose from 'mongoose';
import morgan from 'morgan';
import cors from 'cors';
import swaggerUi from 'swagger-ui-express';
import { swaggerSpec } from './docs/swagger';
import { rateLimit } from 'express-rate-limit';
import { env } from './config/env';
import { AppError } from './utils/AppError';
import { buildAuthRouter } from './modules/auth/auth.routes';
import { usersRouter } from './modules/users/users.routes';
import { movieRouter } from './modules/movies/movies.routes';
import { reviewsRouter } from './modules/reviews/reviews.routes';
import { notFound } from './middlewares/notFound';
import { errorHandler } from './middlewares/errorHandler';

export interface AppOptions {
  /** Max account requests (login, register, profile update, password change, account deletion) per client per 15 minutes (default: AUTH_RATE_LIMIT). */
  authRateLimit?: number;
  /** "*" or comma-separated allowed origins (default: CORS_ORIGIN). */
  corsOrigin?: string;
}

/** "*" (allow any origin) or the list of allowed origins, ignoring spaces and empty entries. */
export function parseCorsOrigin(value: string): '*' | string[] {
  const origins = value
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean);
  return origins.includes('*') ? '*' : origins;
}

export function createApp(options: AppOptions = {}): express.Express {
  const { authRateLimit = env.AUTH_RATE_LIMIT, corsOrigin = env.CORS_ORIGIN } = options;
  const app = express();

  // Behind a reverse proxy, req.ip must come from X-Forwarded-For, or every client shares one rate-limit bucket.
  app.set('trust proxy', env.TRUST_PROXY);
  app.use(helmet());
  app.use(cors({ origin: parseCorsOrigin(corsOrigin) }));
  // One log line per request (method, path, status, time); silent during tests.
  if (env.NODE_ENV !== 'test') app.use(morgan(env.NODE_ENV === 'production' ? 'combined' : 'dev'));
  app.use(express.json({ limit: '100kb' }));

  app.get('/api/health', (_req, res) => {
    const connected = mongoose.connection.readyState === mongoose.ConnectionStates.connected;
    res.status(connected ? 200 : 503).json({ status: connected ? 'ok' : 'unavailable' });
  });

  app.get('/api-docs.json', (_req, res) => {
    res.json(swaggerSpec);
  });
  app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec, { customSiteTitle: 'Movie Reviews API' }));

  const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: authRateLimit,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    handler: (_req, _res, next) =>
      next(new AppError(429, 'TOO_MANY_REQUESTS', 'Too many attempts, please try again later')),
  });
  app.use('/api/auth', buildAuthRouter(authLimiter));
  app.use('/api/users', usersRouter);
  app.use('/api/movies', movieRouter);
  app.use('/api/reviews', reviewsRouter);

  app.use(notFound);
  app.use(errorHandler);

  return app;
}
