import request from 'supertest';
import { createApp } from '../../src/app';
import { Review } from '../../src/modules/reviews/review.model';
import { useTestDb } from '../helpers/db';
import { authHeader, createUser, seedMovie, seedReview } from '../helpers/factories';

useTestDb();
beforeAll(() => Review.init());
const app = createApp();

const review = { rating: 8, text: 'Loved it.' };

async function movieByOwner() {
  const owner = await createUser();
  const movie = await seedMovie(owner.actor);
  return { owner, movie };
}

describe('POST /api/movies/:movieId/reviews', () => {
  it('requires authentication', async () => {
    const { movie } = await movieByOwner();
    expect((await request(app).post(`/api/movies/${movie.id}/reviews`).send(review)).status).toBe(401);
  });

  it('creates a review and the movie shows the new count and average', async () => {
    const { movie } = await movieByOwner();
    const reviewer = await createUser();
    const res = await request(app).post(`/api/movies/${movie.id}/reviews`).set(authHeader(reviewer.token)).send(review);
    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({ rating: 8, text: 'Loved it.', movie: movie.id, user: { id: reviewer.user.id, username: reviewer.user.username } });

    const details = await request(app).get(`/api/movies/${movie.id}`);
    expect(details.body).toMatchObject({ reviewCount: 1, averageRating: 8 });
  });

  it('rejects a second review by the same user with 409', async () => {
    const { movie } = await movieByOwner();
    const reviewer = await createUser();
    await request(app).post(`/api/movies/${movie.id}/reviews`).set(authHeader(reviewer.token)).send(review);
    const res = await request(app).post(`/api/movies/${movie.id}/reviews`).set(authHeader(reviewer.token)).send(review);
    expect(res.status).toBe(409);
  });

  it.each([['user'], ['movie']])('rejects a body that sets %s', async (field) => {
    const { movie, owner } = await movieByOwner();
    const reviewer = await createUser();
    const res = await request(app)
      .post(`/api/movies/${movie.id}/reviews`)
      .set(authHeader(reviewer.token))
      .send({ ...review, [field]: owner.user.id });
    expect(res.status).toBe(400);
  });

  it('returns 400 INVALID_ID for a malformed movie id', async () => {
    const { token } = await createUser();
    const res = await request(app).post('/api/movies/abc/reviews').set(authHeader(token)).send(review);
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('INVALID_ID');
  });
});

describe('GET /api/movies/:movieId/reviews', () => {
  it('lists reviews publicly with the author username', async () => {
    const { movie } = await movieByOwner();
    const reviewer = await createUser();
    await seedReview(movie.id, reviewer.actor, 6);
    const res = await request(app).get(`/api/movies/${movie.id}/reviews`);
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ total: 1, page: 1 });
    expect(res.body.data[0].user.username).toBe(reviewer.user.username);
    expect(res.body.data[0].user).not.toHaveProperty('email');
  });
});

describe('/api/reviews/:id', () => {
  it('returns a single review publicly', async () => {
    const { movie, owner } = await movieByOwner();
    const r = await seedReview(movie.id, owner.actor, 6);
    const res = await request(app).get(`/api/reviews/${r.id}`);
    expect(res.status).toBe(200);
    expect(res.body.id).toBe(r.id);
  });

  it('lets the author edit and updates the movie average', async () => {
    const { movie, owner } = await movieByOwner();
    const r = await seedReview(movie.id, owner.actor, 6);
    const res = await request(app).patch(`/api/reviews/${r.id}`).set(authHeader(owner.token)).send({ rating: 9 });
    expect(res.status).toBe(200);
    expect(res.body.rating).toBe(9);
    expect((await request(app).get(`/api/movies/${movie.id}`)).body.averageRating).toBe(9);
  });

  it('forbids other users and admins from editing', async () => {
    const { movie, owner } = await movieByOwner();
    const other = await createUser();
    const admin = await createUser({ role: 'admin' });
    const r = await seedReview(movie.id, owner.actor, 6);
    expect((await request(app).patch(`/api/reviews/${r.id}`).set(authHeader(other.token)).send({ rating: 1 })).status).toBe(403);
    expect((await request(app).patch(`/api/reviews/${r.id}`).set(authHeader(admin.token)).send({ rating: 1 })).status).toBe(403);
  });

  it('lets an admin delete and resets the movie count', async () => {
    const { movie, owner } = await movieByOwner();
    const admin = await createUser({ role: 'admin' });
    const r = await seedReview(movie.id, owner.actor, 6);
    expect((await request(app).delete(`/api/reviews/${r.id}`).set(authHeader(admin.token))).status).toBe(204);
    expect((await request(app).get(`/api/movies/${movie.id}`)).body).toMatchObject({ reviewCount: 0, averageRating: null });
  });

  it('returns 400 INVALID_ID for a malformed review id', async () => {
    expect((await request(app).get('/api/reviews/abc')).body.error.code).toBe('INVALID_ID');
  });
});
