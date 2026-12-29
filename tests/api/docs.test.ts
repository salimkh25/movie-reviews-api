import request from 'supertest';
import { createApp } from '../../src/app';
import { GENRES } from '../../src/modules/movies/genres';
import { MOVIE_SORTS } from '../../src/modules/movies/movies.schemas';

const app = createApp();

const EXPECTED_PATHS = [
  '/api/health',
  '/api/auth/register',
  '/api/auth/login',
  '/api/auth/me',
  '/api/auth/me/password',
  '/api/auth/me/reviews',
  '/api/auth/logout',
  '/api/users',
  '/api/users/{id}',
  '/api/users/{id}/role',
  '/api/movies',
  '/api/movies/{id}',
  '/api/movies/{movieId}/reviews',
  '/api/reviews/{id}',
];

const PUBLIC_WRITES = ['/api/auth/register', '/api/auth/login'];

describe('Swagger documentation', () => {
  it('serves an OpenAPI 3 document covering every route', async () => {
    const res = await request(app).get('/api-docs.json');
    expect(res.status).toBe(200);
    expect(res.body.openapi).toMatch(/^3\./);
    expect(Object.keys(res.body.paths).sort()).toEqual([...EXPECTED_PATHS].sort());
  });

  it('marks every protected operation with bearerAuth', async () => {
    const { body } = await request(app).get('/api-docs.json');
    const missing: string[] = [];
    for (const [path, ops] of Object.entries<any>(body.paths)) {
      for (const [method, op] of Object.entries<any>(ops)) {
        const isWrite = method !== 'get';
        const isAdminOrMe = path.startsWith('/api/users') || path.startsWith('/api/auth/me');
        if ((isWrite && !PUBLIC_WRITES.includes(path)) || isAdminOrMe) {
          if (!op.security?.some((s: Record<string, unknown>) => 'bearerAuth' in s))
            missing.push(`${method.toUpperCase()} ${path}`);
        }
      }
    }
    expect(missing).toEqual([]);
  });

  it('documents every query parameter of the movie search', async () => {
    const { body } = await request(app).get('/api-docs.json');
    const names = body.paths['/api/movies'].get.parameters.map((p: any) => p.name ?? p.$ref);
    for (const name of ['title', 'genre', 'director', 'actor', 'year', 'minRating', 'sort']) {
      expect(names).toContain(name);
    }
  });

  it('does not mark any field required on PATCH bodies', async () => {
    const { body } = await request(app).get('/api-docs.json');
    for (const name of ['MovieUpdate', 'ReviewUpdate']) {
      const schema = body.components.schemas[name];
      expect(JSON.stringify(schema)).not.toContain('required');
      expect(schema.allOf).toBeUndefined();
      expect(schema.minProperties).toBe(1);
      expect(schema.additionalProperties).toBe(false);
    }
  });

  it('takes the genre list from the code instead of a hand-copied list', async () => {
    const { body } = await request(app).get('/api-docs.json');
    expect(body.components.schemas.Genre.enum).toEqual([...GENRES]);
    const genreParam = body.paths['/api/movies'].get.parameters.find((p: any) => p.name === 'genre');
    expect(genreParam.schema).toEqual({ $ref: '#/components/schemas/Genre' });
  });

  it('documents the year range, review-count sort and a nullable average rating', async () => {
    const { body } = await request(app).get('/api-docs.json');
    const params = body.paths['/api/movies'].get.parameters;
    const names = params.map((p: any) => p.name);
    expect(names).toEqual(expect.arrayContaining(['yearFrom', 'yearTo']));
    expect(params.find((p: any) => p.name === 'sort').schema).toEqual({ $ref: '#/components/schemas/MovieSort' });
    expect(body.components.schemas.MovieSort.enum).toEqual([...MOVIE_SORTS]);
    expect(params.find((p: any) => p.name === 'year').schema).toMatchObject({ minimum: 1888 });
    expect(body.components.schemas.Movie.properties.averageRating.nullable).toBe(true);
  });

  it('serves the Swagger UI', async () => {
    const res = await request(app).get('/api-docs/');
    expect(res.status).toBe(200);
    expect(res.text).toContain('swagger-ui');
  });

  it('documents length limits on password fields and the text search parameters', async () => {
    const { body } = await request(app).get('/api-docs.json');
    const bodySchema = (path: string, method: string) =>
      body.paths[path][method].requestBody.content['application/json'].schema;
    expect(bodySchema('/api/auth/me', 'delete').properties.password).toMatchObject({ minLength: 1, maxLength: 72 });
    expect(bodySchema('/api/auth/me/password', 'patch').properties.currentPassword).toMatchObject({
      minLength: 1,
      maxLength: 72,
    });
    expect(bodySchema('/api/auth/me', 'patch').minProperties).toBe(1);
    const params = body.paths['/api/movies'].get.parameters;
    const limits = { title: 200, director: 100, actor: 100 };
    for (const [name, maxLength] of Object.entries(limits)) {
      expect(params.find((p: any) => p.name === name).schema).toMatchObject({ minLength: 1, maxLength });
    }
    expect(body.paths['/api/auth/me/password'].patch.responses['429']).toBeDefined();
    expect(body.paths['/api/auth/me'].delete.responses['429']).toBeDefined();
  });

  it('documents the page and email limits, the Genre enum on movies and the failing health check', async () => {
    const { body } = await request(app).get('/api-docs.json');
    const { parameters, schemas } = body.components;
    expect(parameters.Page.schema.maximum).toBe(100_000);
    expect(schemas.RegisterInput.properties.email.maxLength).toBe(254);
    expect(schemas.Movie.properties.genres.items).toEqual({ $ref: '#/components/schemas/Genre' });
    expect(body.paths['/api/health'].get.responses['503']).toBeDefined();
    expect(body.paths['/api/auth/me'].patch.responses['429']).toBeDefined();
  });
});
