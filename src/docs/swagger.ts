import path from 'path';
import swaggerJsdoc from 'swagger-jsdoc';
import { MAX_PAGE } from '../utils/pagination';
import { GENRES } from '../modules/movies/genres';
import { MOVIE_SORTS } from '../modules/movies/movies.schemas';

const errorResponse = (description: string) => ({
  description,
  content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } },
});

const paginated = (item: string) => ({
  type: 'object',
  properties: {
    data: { type: 'array', items: { $ref: `#/components/schemas/${item}` } },
    page: { type: 'integer', example: 1 },
    limit: { type: 'integer', example: 20 },
    total: { type: 'integer', example: 42 },
    totalPages: { type: 'integer', example: 3 },
  },
});

const movieInputProperties = {
  title: { type: 'string', minLength: 1, maxLength: 200, example: 'The Matrix' },
  releaseYear: { type: 'integer', minimum: 1888, example: 1999, description: 'Up to the current year + 5' },
  genres: {
    type: 'array',
    minItems: 1,
    maxItems: 5,
    uniqueItems: true,
    items: { $ref: '#/components/schemas/Genre' },
    example: ['Sci-Fi', 'Action'],
  },
  director: { type: 'string', minLength: 1, maxLength: 100, example: 'Lana Wachowski' },
  actors: {
    type: 'array',
    maxItems: 50,
    uniqueItems: true,
    items: { type: 'string', minLength: 1, maxLength: 100 },
    example: ['Keanu Reeves', 'Carrie-Anne Moss'],
  },
  description: { type: 'string', maxLength: 2000, example: 'A hacker discovers the world is a simulation.' },
};

const reviewInputProperties = {
  rating: { type: 'integer', minimum: 1, maximum: 10, example: 8 },
  text: { type: 'string', minLength: 1, maxLength: 2000, example: 'Mind-bending and stylish.' },
};

const definition = {
  openapi: '3.0.3',
  info: {
    title: 'Movie Reviews API',
    version: '1.0.0',
    description:
      'REST API for a movie catalog with user reviews and ratings.\n\n' +
      '**Auth:** register or log in, copy the `token`, click **Authorize** and paste it. ' +
      'Reading is public; writing needs a token. Movies can be edited/deleted by their creator or an admin; ' +
      'reviews can be edited only by their author and deleted by the author or an admin.',
  },
  servers: [{ url: '/' }],
  paths: {
    '/api/health': {
      get: {
        tags: ['Health'],
        summary: 'Health check',
        responses: {
          200: {
            description: 'Service is up',
            content: {
              'application/json': {
                schema: { type: 'object', properties: { status: { type: 'string', example: 'ok' } } },
              },
            },
          },
          503: {
            description: 'The database is not connected',
            content: {
              'application/json': {
                schema: { type: 'object', properties: { status: { type: 'string', example: 'unavailable' } } },
              },
            },
          },
        },
      },
    },
  },
  tags: [
    { name: 'Auth', description: 'Register, log in and out, and manage your own account and reviews' },
    { name: 'Movies', description: 'Movie catalog, search and details' },
    { name: 'Reviews', description: 'Reviews and ratings' },
    { name: 'Users', description: 'User management (admin only)' },
    { name: 'Health', description: 'Service status' },
  ],
  components: {
    securitySchemes: {
      bearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' },
    },
    parameters: {
      Page: { name: 'page', in: 'query', schema: { type: 'integer', minimum: 1, maximum: MAX_PAGE, default: 1 } },
      Limit: { name: 'limit', in: 'query', schema: { type: 'integer', minimum: 1, maximum: 100, default: 20 } },
      IdPath: {
        name: 'id',
        in: 'path',
        required: true,
        schema: { type: 'string', example: '665f1c2a9b1e8a0012345678' },
      },
      MovieIdPath: {
        name: 'movieId',
        in: 'path',
        required: true,
        schema: { type: 'string', example: '665f1c2a9b1e8a0012345678' },
      },
    },
    responses: {
      ValidationError: errorResponse('Invalid input (VALIDATION_ERROR) or malformed id (INVALID_ID)'),
      Unauthorized: errorResponse('Missing, invalid or expired token'),
      Forbidden: errorResponse('Authenticated but not allowed'),
      NotFound: errorResponse('Resource not found'),
      Conflict: errorResponse('Duplicate resource'),
      TooManyRequests: errorResponse('Too many attempts, please try again later'),
    },
    schemas: {
      Error: {
        type: 'object',
        properties: {
          error: {
            type: 'object',
            properties: {
              code: {
                type: 'string',
                enum: [
                  'VALIDATION_ERROR',
                  'INVALID_ID',
                  'UNAUTHORIZED',
                  'FORBIDDEN',
                  'NOT_FOUND',
                  'CONFLICT',
                  'PAYLOAD_TOO_LARGE',
                  'TOO_MANY_REQUESTS',
                  'INTERNAL_ERROR',
                ],
              },
              message: { type: 'string' },
              details: {
                type: 'array',
                items: { type: 'object', properties: { path: { type: 'string' }, message: { type: 'string' } } },
              },
            },
          },
        },
      },
      User: {
        type: 'object',
        properties: {
          id: { type: 'string' },
          username: { type: 'string', example: 'alice' },
          email: { type: 'string', example: 'alice@example.com' },
          role: { type: 'string', enum: ['user', 'admin'] },
          createdAt: { type: 'string', format: 'date-time' },
          updatedAt: { type: 'string', format: 'date-time' },
        },
      },
      RegisterInput: {
        type: 'object',
        required: ['username', 'email', 'password'],
        additionalProperties: false,
        properties: {
          username: { type: 'string', minLength: 3, maxLength: 30, pattern: '^[a-zA-Z0-9_]+$', example: 'alice' },
          email: { type: 'string', format: 'email', maxLength: 254, example: 'alice@example.com' },
          password: {
            type: 'string',
            minLength: 8,
            maxLength: 72,
            description: 'At most 72 bytes in UTF-8 (a Hebrew letter is 2 bytes)',
            example: 'password123',
          },
        },
      },
      LoginInput: {
        type: 'object',
        required: ['email', 'password'],
        additionalProperties: false,
        properties: {
          email: { type: 'string', format: 'email', example: 'alice@example.com' },
          password: { type: 'string', minLength: 1, maxLength: 72, example: 'password123' },
        },
      },
      AuthResult: {
        type: 'object',
        properties: { user: { $ref: '#/components/schemas/User' }, token: { type: 'string' } },
      },
      Genre: { type: 'string', enum: [...GENRES] },
      MovieSort: { type: 'string', enum: [...MOVIE_SORTS], default: '-createdAt' },
      MovieInput: {
        type: 'object',
        required: ['title', 'releaseYear', 'genres', 'director'],
        additionalProperties: false,
        properties: movieInputProperties,
      },
      MovieUpdate: {
        type: 'object',
        description: 'Any subset of the MovieInput fields (at least one).',
        minProperties: 1,
        additionalProperties: false,
        properties: movieInputProperties,
        example: { title: 'The Matrix (Remastered)' },
      },
      Movie: {
        type: 'object',
        properties: {
          id: { type: 'string' },
          title: { type: 'string' },
          releaseYear: { type: 'integer' },
          genres: { type: 'array', items: { $ref: '#/components/schemas/Genre' } },
          director: { type: 'string' },
          actors: { type: 'array', items: { type: 'string' } },
          description: { type: 'string' },
          createdBy: { type: 'string', description: 'Id of the user who added the movie' },
          reviewCount: { type: 'integer', example: 3 },
          averageRating: {
            type: 'number',
            nullable: true,
            example: 7.7,
            description: '1 decimal; null when the movie has no reviews yet',
          },
          createdAt: { type: 'string', format: 'date-time' },
          updatedAt: { type: 'string', format: 'date-time' },
        },
      },
      ReviewInput: {
        type: 'object',
        required: ['rating', 'text'],
        additionalProperties: false,
        properties: reviewInputProperties,
      },
      ReviewUpdate: {
        type: 'object',
        description: 'Any subset of the ReviewInput fields (at least one).',
        minProperties: 1,
        additionalProperties: false,
        properties: reviewInputProperties,
        example: { rating: 9 },
      },
      Review: {
        type: 'object',
        properties: {
          id: { type: 'string' },
          movie: { type: 'string' },
          user: {
            type: 'object',
            properties: { id: { type: 'string', nullable: true }, username: { type: 'string' } },
          },
          rating: { type: 'integer' },
          text: { type: 'string' },
          createdAt: { type: 'string', format: 'date-time' },
          updatedAt: { type: 'string', format: 'date-time' },
        },
      },
      PaginatedMovies: paginated('Movie'),
      PaginatedReviews: paginated('Review'),
      PaginatedUsers: paginated('User'),
    },
  },
};

export const swaggerSpec = swaggerJsdoc({
  definition,
  // Picks up the @openapi blocks from the route files (ts in dev/tests, js after build).
  apis: [path.join(__dirname, '../modules/**/*.routes.{ts,js}')],
}) as Record<string, unknown>;
