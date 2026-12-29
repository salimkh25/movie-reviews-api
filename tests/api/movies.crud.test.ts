import { Types } from 'mongoose';
import request from 'supertest';
import { createApp } from '../../src/app';
import { Movie } from '../../src/modules/movies/movie.model';
import { useTestDb } from '../helpers/db';
import { authHeader, createUser, movieInput, seedMovie } from '../helpers/factories';

useTestDb();
const app = createApp();

describe('POST /api/movies', () => {
  it('requires authentication', async () => {
    expect((await request(app).post('/api/movies').send(movieInput())).status).toBe(401);
  });

  it('creates a movie owned by the caller', async () => {
    const { token, user } = await createUser();
    const res = await request(app)
      .post('/api/movies')
      .set(authHeader(token))
      .send(movieInput({ title: 'Heat' }));
    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({ title: 'Heat', createdBy: user.id, reviewCount: 0, averageRating: null });
  });

  it('rejects server-owned fields in the body', async () => {
    const { token } = await createUser();
    const res = await request(app)
      .post('/api/movies')
      .set(authHeader(token))
      .send({ ...movieInput(), averageRating: 9 });
    expect(res.status).toBe(400);
    expect(await Movie.countDocuments()).toBe(0);
  });

  it('rejects a duplicate title and year with 409', async () => {
    const { token } = await createUser();
    const body = movieInput({ title: 'Heat', releaseYear: 1995 });
    await request(app).post('/api/movies').set(authHeader(token)).send(body);
    expect((await request(app).post('/api/movies').set(authHeader(token)).send(body)).status).toBe(409);
  });

  it('returns 400 for malformed JSON', async () => {
    const { token } = await createUser();
    const res = await request(app)
      .post('/api/movies')
      .set(authHeader(token))
      .set('Content-Type', 'application/json')
      .send('{bad');
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });
});

describe('GET /api/movies/:id', () => {
  it('shows the movie with its review count and average rating (public)', async () => {
    const { actor } = await createUser();
    const movie = await seedMovie(actor);
    const res = await request(app).get(`/api/movies/${movie.id}`);
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ id: movie.id, title: movie.title, reviewCount: 0, averageRating: null });
  });

  it('returns 400 INVALID_ID for a malformed id', async () => {
    const res = await request(app).get('/api/movies/123');
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('INVALID_ID');
  });

  it('returns 404 for an unknown id', async () => {
    expect((await request(app).get(`/api/movies/${new Types.ObjectId()}`)).status).toBe(404);
  });
});

describe('PATCH /api/movies/:id', () => {
  it('forbids users who did not create the movie', async () => {
    const owner = await createUser();
    const other = await createUser();
    const movie = await seedMovie(owner.actor);
    const res = await request(app).patch(`/api/movies/${movie.id}`).set(authHeader(other.token)).send({ title: 'X' });
    expect(res.status).toBe(403);
  });

  it('lets the owner update', async () => {
    const owner = await createUser();
    const movie = await seedMovie(owner.actor);
    const res = await request(app)
      .patch(`/api/movies/${movie.id}`)
      .set(authHeader(owner.token))
      .send({ title: 'New title' });
    expect(res.status).toBe(200);
    expect(res.body.title).toBe('New title');
  });

  it('rejects an attempt to change the owner', async () => {
    const owner = await createUser();
    const other = await createUser();
    const movie = await seedMovie(owner.actor);
    const res = await request(app)
      .patch(`/api/movies/${movie.id}`)
      .set(authHeader(owner.token))
      .send({ createdBy: other.user.id });
    expect(res.status).toBe(400);
    expect(String((await Movie.findById(movie.id))!.createdBy)).toBe(owner.user.id);
  });
});

describe('DELETE /api/movies/:id', () => {
  it('lets an admin delete any movie', async () => {
    const owner = await createUser();
    const admin = await createUser({ role: 'admin' });
    const movie = await seedMovie(owner.actor);
    expect((await request(app).delete(`/api/movies/${movie.id}`).set(authHeader(admin.token))).status).toBe(204);
    expect((await request(app).get(`/api/movies/${movie.id}`)).status).toBe(404);
  });
});

describe('request body limits', () => {
  it('returns 413 for an oversized body', async () => {
    const { token } = await createUser();
    const res = await request(app)
      .post('/api/movies')
      .set(authHeader(token))
      .send({ title: 'x'.repeat(200_000) });
    expect(res.status).toBe(413);
    expect(res.body.error.code).toBe('PAYLOAD_TOO_LARGE');
  });
});

describe('movie permissions over HTTP (full matrix)', () => {
  it('DELETE: 401 anonymous, 403 another user, 204 owner, then 404', async () => {
    const owner = await createUser();
    const other = await createUser();
    const movie = await seedMovie(owner.actor);
    const url = `/api/movies/${movie.id}`;
    expect((await request(app).delete(url)).status).toBe(401);
    expect((await request(app).delete(url).set(authHeader(other.token))).status).toBe(403);
    expect((await request(app).delete(url).set(authHeader(owner.token))).status).toBe(204);
    expect((await request(app).delete(url).set(authHeader(owner.token))).status).toBe(404);
  });

  it('PATCH: 401 anonymous, 200 admin, 404 unknown id', async () => {
    const owner = await createUser();
    const admin = await createUser({ role: 'admin' });
    const movie = await seedMovie(owner.actor);
    expect((await request(app).patch(`/api/movies/${movie.id}`).send({ title: 'X' })).status).toBe(401);
    const byAdmin = await request(app)
      .patch(`/api/movies/${movie.id}`)
      .set(authHeader(admin.token))
      .send({ title: 'Fixed by admin' });
    expect(byAdmin.status).toBe(200);
    expect(byAdmin.body.title).toBe('Fixed by admin');
    const missing = await request(app)
      .patch(`/api/movies/${new Types.ObjectId()}`)
      .set(authHeader(admin.token))
      .send({ title: 'X' });
    expect(missing.status).toBe(404);
  });

  it('PATCH: 409 when renaming onto an existing title and year (any letter case)', async () => {
    const { actor, token } = await createUser();
    await seedMovie(actor, { title: 'Heat', releaseYear: 1995 });
    const other = await seedMovie(actor, { title: 'Other', releaseYear: 1995 });
    const res = await request(app).patch(`/api/movies/${other.id}`).set(authHeader(token)).send({ title: 'HEAT' });
    expect(res.status).toBe(409);
  });
});

it('returns 400, not 500, for an absurdly large page', async () => {
  const res = await request(app).get('/api/movies?page=100000000000000000000');
  expect(res.status).toBe(400);
  expect(res.body.error.code).toBe('VALIDATION_ERROR');
});
