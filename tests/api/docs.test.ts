import request from 'supertest';
import { createApp } from '../../src/app';

const app = createApp();

const EXPECTED_PATHS = [
  '/api/auth/register',
  '/api/auth/login',
  '/api/auth/me',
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
        const isAdminOrMe = path.startsWith('/api/users') || path === '/api/auth/me';
        if ((isWrite && !PUBLIC_WRITES.includes(path)) || isAdminOrMe) {
          if (!op.security?.some((s: Record<string, unknown>) => 'bearerAuth' in s)) missing.push(`${method.toUpperCase()} ${path}`);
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

  it('serves the Swagger UI', async () => {
    const res = await request(app).get('/api-docs/');
    expect(res.status).toBe(200);
    expect(res.text).toContain('swagger-ui');
  });
});
