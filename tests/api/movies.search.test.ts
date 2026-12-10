import request from 'supertest';
import { createApp } from '../../src/app';
import { useTestDb } from '../helpers/db';
import { createUser } from '../helpers/factories';
import { seedSearchMovies } from '../helpers/searchFixtures';

// Read-only suite: seed once instead of before every test.
useTestDb({ clearBetweenTests: false });
beforeAll(async () => seedSearchMovies((await createUser()).actor));
const app = createApp();

describe('GET /api/movies', () => {
  it('is public and returns the paginated shape', async () => {
    const res = await request(app).get('/api/movies?genre=Crime&page=1');
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ page: 1, limit: 20, total: 1, totalPages: 1 });
    expect(res.body.data[0]).toMatchObject({ title: 'Heat', reviewCount: 0 });
  });

  it('handles regex metacharacters without failing', async () => {
    const res = await request(app).get('/api/movies?title=(');
    expect(res.status).toBe(200);
    expect(res.body.data).toEqual([]);
  });

  it.each([
    ['limit above 100', 'limit=1000'],
    ['an unknown sort field', 'sort=password'],
    ['an unknown parameter', 'foo=1'],
    ['an unknown genre', 'genre=Bollywood'],
    ['a minRating above 10', 'minRating=11'],
  ])('rejects %s with 400', async (_label, qs) => {
    expect((await request(app).get(`/api/movies?${qs}`)).status).toBe(400);
  });
});
