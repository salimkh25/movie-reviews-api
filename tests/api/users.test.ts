import jwt from 'jsonwebtoken';
import request from 'supertest';
import { createApp } from '../../src/app';
import { useTestDb } from '../helpers/db';
import { authHeader, createUser } from '../helpers/factories';

useTestDb();
const app = createApp();

describe('/api/users (admin only)', () => {
  it('returns 401 for anonymous requests', async () => {
    expect((await request(app).get('/api/users')).status).toBe(401);
  });

  it('returns 403 for a regular user', async () => {
    const { token } = await createUser();
    expect((await request(app).get('/api/users').set(authHeader(token))).status).toBe(403);
  });

  it('lists users for an admin without password hashes', async () => {
    const admin = await createUser({ role: 'admin' });
    await createUser();
    const res = await request(app).get('/api/users').set(authHeader(admin.token));
    expect(res.status).toBe(200);
    expect(res.body.total).toBe(2);
    for (const u of res.body.data) expect(u).not.toHaveProperty('passwordHash');
  });

  it('applies a promotion immediately, even to an already issued token', async () => {
    const admin = await createUser({ role: 'admin' });
    const user = await createUser();
    const promote = await request(app)
      .patch(`/api/users/${user.user.id}/role`)
      .set(authHeader(admin.token))
      .send({ role: 'admin' });
    expect(promote.status).toBe(200);
    expect(promote.body.role).toBe('admin');
    expect((await request(app).get('/api/users').set(authHeader(user.token))).status).toBe(200);
  });

  it('rejects an invalid role value', async () => {
    const admin = await createUser({ role: 'admin' });
    const user = await createUser();
    const res = await request(app).patch(`/api/users/${user.user.id}/role`).set(authHeader(admin.token)).send({ role: 'god' });
    expect(res.status).toBe(400);
  });

  it('returns 400 INVALID_ID for a malformed id', async () => {
    const admin = await createUser({ role: 'admin' });
    const res = await request(app).get('/api/users/123').set(authHeader(admin.token));
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('INVALID_ID');
  });

  it('returns a single user and deletes one with 204', async () => {
    const admin = await createUser({ role: 'admin' });
    const user = await createUser();
    const got = await request(app).get(`/api/users/${user.user.id}`).set(authHeader(admin.token));
    expect(got.status).toBe(200);
    expect(got.body.username).toBe(user.user.username);
    const del = await request(app).delete(`/api/users/${user.user.id}`).set(authHeader(admin.token));
    expect(del.status).toBe(204);
    expect((await request(app).get(`/api/users/${user.user.id}`).set(authHeader(admin.token))).status).toBe(404);
  });

  it('returns 401 for a token signed with another secret', async () => {
    const admin = await createUser({ role: 'admin' });
    const forged = jwt.sign({ sub: admin.user.id }, 'not-the-real-secret');
    expect((await request(app).get('/api/users').set(authHeader(forged))).status).toBe(401);
  });
});
