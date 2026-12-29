import request from 'supertest';
import { createApp } from '../../src/app';
import { getMovieById } from '../../src/modules/movies/movies.service';
import { Review } from '../../src/modules/reviews/review.model';
import { useTestDb } from '../helpers/db';
import { authHeader, createUser, seedMovie, seedReview } from '../helpers/factories';

useTestDb();
const app = createApp();

describe('PATCH /api/auth/me/password', () => {
  it('changes the password, returns a new token and invalidates old tokens', async () => {
    const { token, user, password } = await createUser();
    const res = await request(app)
      .patch('/api/auth/me/password')
      .set(authHeader(token))
      .send({ currentPassword: password, newPassword: 'brand-new-pass' });
    expect(res.status).toBe(200);
    expect(res.body.token).toEqual(expect.any(String));

    expect((await request(app).get('/api/auth/me').set(authHeader(token))).status).toBe(401);
    expect((await request(app).get('/api/auth/me').set(authHeader(res.body.token))).status).toBe(200);
    const login = await request(app).post('/api/auth/login').send({ email: user.email, password: 'brand-new-pass' });
    expect(login.status).toBe(200);
  });

  it('requires the current password', async () => {
    const { token } = await createUser();
    const res = await request(app)
      .patch('/api/auth/me/password')
      .set(authHeader(token))
      .send({ currentPassword: 'wrong-password', newPassword: 'brand-new-pass' });
    expect(res.status).toBe(401);
  });

  it('validates the new password', async () => {
    const { token, password } = await createUser();
    const res = await request(app)
      .patch('/api/auth/me/password')
      .set(authHeader(token))
      .send({ currentPassword: password, newPassword: 'short' });
    expect(res.status).toBe(400);
  });

  it('rejects a new password longer than 72 bytes, so its end is never silently ignored by bcrypt', async () => {
    const { token, password } = await createUser();
    const res = await request(app)
      .patch('/api/auth/me/password')
      .set(authHeader(token))
      .send({ currentPassword: password, newPassword: 'א'.repeat(36) + 'XYZ' });
    expect(res.status).toBe(400);
  });
});

describe('POST /api/auth/logout', () => {
  it('invalidates every token the user holds', async () => {
    const { token } = await createUser();
    expect((await request(app).post('/api/auth/logout').set(authHeader(token))).status).toBe(204);
    expect((await request(app).get('/api/auth/me').set(authHeader(token))).status).toBe(401);
  });

  it('requires authentication', async () => {
    expect((await request(app).post('/api/auth/logout')).status).toBe(401);
  });
});

describe('DELETE /api/auth/me', () => {
  it('deletes the account and its reviews after confirming the password', async () => {
    const owner = await createUser();
    const me = await createUser();
    const movie = await seedMovie(owner.actor);
    await seedReview(movie.id, me.actor, 2);
    await seedReview(movie.id, owner.actor, 8);

    const res = await request(app).delete('/api/auth/me').set(authHeader(me.token)).send({ password: me.password });
    expect(res.status).toBe(204);
    expect(await Review.countDocuments({ user: me.user.id })).toBe(0);
    expect(await getMovieById(movie.id)).toMatchObject({ reviewCount: 1, averageRating: 8 });
    expect((await request(app).get('/api/auth/me').set(authHeader(me.token))).status).toBe(401);
  });

  it('refuses a wrong password', async () => {
    const me = await createUser();
    const res = await request(app)
      .delete('/api/auth/me')
      .set(authHeader(me.token))
      .send({ password: 'wrong-password' });
    expect(res.status).toBe(401);
  });

  it('does not let an admin delete their own account (the system could end up with no admin)', async () => {
    const admin = await createUser({ role: 'admin' });
    const res = await request(app)
      .delete('/api/auth/me')
      .set(authHeader(admin.token))
      .send({ password: admin.password });
    expect(res.status).toBe(400);
  });
});

describe('auth rate limiting', () => {
  it('returns 429 after too many login attempts from one client', async () => {
    const limited = createApp({ authRateLimit: 2 });
    const attempt = () =>
      request(limited).post('/api/auth/login').send({ email: 'x@example.com', password: 'whatever1' });
    expect((await attempt()).status).toBe(401);
    expect((await attempt()).status).toBe(401);
    const third = await attempt();
    expect(third.status).toBe(429);
    expect(third.body.error.code).toBe('TOO_MANY_REQUESTS');
  });
});

describe('rate limiting on password-checking endpoints', () => {
  it('limits password-change attempts', async () => {
    const limited = createApp({ authRateLimit: 2 });
    const { token } = await createUser();
    const attempt = () =>
      request(limited)
        .patch('/api/auth/me/password')
        .set(authHeader(token))
        .send({ currentPassword: 'wrong-guess', newPassword: 'new-password-1' });
    expect((await attempt()).status).toBe(401);
    expect((await attempt()).status).toBe(401);
    expect((await attempt()).status).toBe(429);
  });

  it('limits account-deletion attempts', async () => {
    const limited = createApp({ authRateLimit: 1 });
    const { token } = await createUser();
    const attempt = () =>
      request(limited).delete('/api/auth/me').set(authHeader(token)).send({ password: 'wrong-guess' });
    expect((await attempt()).status).toBe(401);
    expect((await attempt()).status).toBe(429);
  });
});

describe('CORS', () => {
  it('only allows the configured origins', async () => {
    const restricted = createApp({ corsOrigin: 'https://allowed.example' });
    const ok = await request(restricted).get('/api/health').set('Origin', 'https://allowed.example');
    expect(ok.headers['access-control-allow-origin']).toBe('https://allowed.example');
    const blocked = await request(restricted).get('/api/health').set('Origin', 'https://evil.example');
    expect(blocked.headers['access-control-allow-origin']).toBeUndefined();
  });
});

describe('CORS origin parsing', () => {
  it('treats " * " as allow-all', async () => {
    const res = await request(createApp({ corsOrigin: ' * ' }))
      .get('/api/health')
      .set('Origin', 'https://any.example');
    expect(res.headers['access-control-allow-origin']).toBe('*');
  });

  it('ignores empty entries from trailing commas', async () => {
    const restricted = createApp({ corsOrigin: 'https://a.example, ,' });
    expect(
      (await request(restricted).get('/api/health').set('Origin', 'https://a.example')).headers[
        'access-control-allow-origin'
      ],
    ).toBe('https://a.example');
  });
});

describe('own profile', () => {
  it('lets a user update their username and email', async () => {
    const { token } = await createUser();
    const res = await request(app)
      .patch('/api/auth/me')
      .set(authHeader(token))
      .send({ username: 'renamed_user', email: 'New@Example.com' });
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ username: 'renamed_user', email: 'new@example.com' });
  });

  it('rejects taking another user\u2019s username (any letter case) with 409', async () => {
    const other = await createUser({ username: 'taken_name' });
    const { token } = await createUser();
    const res = await request(app).patch('/api/auth/me').set(authHeader(token)).send({ username: 'TAKEN_NAME' });
    expect(res.status).toBe(409);
    expect(other.user.username).toBe('taken_name');
  });

  it('rejects changing the role through the profile', async () => {
    const { token } = await createUser();
    expect((await request(app).patch('/api/auth/me').set(authHeader(token)).send({ role: 'admin' })).status).toBe(400);
  });

  it('lists my own reviews, newest first', async () => {
    const owner = await createUser();
    const me = await createUser();
    const m1 = await seedMovie(owner.actor);
    const m2 = await seedMovie(owner.actor);
    await seedReview(m1.id, me.actor, 4, 'first');
    await seedReview(m2.id, me.actor, 9, 'second');
    await seedReview(m1.id, owner.actor, 7, 'not mine');
    const res = await request(app).get('/api/auth/me/reviews').set(authHeader(me.token));
    expect(res.status).toBe(200);
    expect(res.body.total).toBe(2);
    expect(res.body.data.map((r: any) => r.text)).toEqual(['second', 'first']);
  });

  it('rejects unknown query parameters on my reviews, like every other list', async () => {
    const { token } = await createUser();
    const res = await request(app).get('/api/auth/me/reviews?foo=1').set(authHeader(token));
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });
});

describe('passwords longer than 72 bytes', () => {
  const password = 'א'.repeat(36); // exactly 72 bytes
  const wrong = password + 'WRONG'; // under 72 characters, over 72 bytes

  it('never accepts the right password with extra text after it', async () => {
    const { token, user } = await createUser({ password });
    const login = await request(app).post('/api/auth/login').send({ email: user.email, password: wrong });
    expect(login.status).toBe(401);
    const change = await request(app)
      .patch('/api/auth/me/password')
      .set(authHeader(token))
      .send({ currentPassword: wrong, newPassword: 'brand-new-pass' });
    expect(change.status).toBe(401);
    const remove = await request(app).delete('/api/auth/me').set(authHeader(token)).send({ password: wrong });
    expect(remove.status).toBe(401);
    expect((await request(app).post('/api/auth/login').send({ email: user.email, password })).status).toBe(200);
  });
});

it('rate-limits profile updates, so the 409 reply cannot be used to test many emails', async () => {
  const limited = createApp({ authRateLimit: 1 });
  const { token } = await createUser();
  const attempt = (username: string) =>
    request(limited).patch('/api/auth/me').set(authHeader(token)).send({ username });
  expect((await attempt('first_name')).status).toBe(200);
  expect((await attempt('second_name')).status).toBe(429);
});
