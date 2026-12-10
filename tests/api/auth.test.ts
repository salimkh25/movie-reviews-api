import jwt from 'jsonwebtoken';
import request from 'supertest';
import { createApp } from '../../src/app';
import { User } from '../../src/modules/users/user.model';
import { useTestDb } from '../helpers/db';
import { authHeader, createUser } from '../helpers/factories';

useTestDb();
const app = createApp();

const body = { username: 'alice', email: 'alice@example.com', password: 'password123' };

describe('POST /api/auth/register', () => {
  it('creates a user and returns it with a token', async () => {
    const res = await request(app).post('/api/auth/register').send(body);
    expect(res.status).toBe(201);
    expect(res.body.token).toEqual(expect.any(String));
    expect(res.body.user).toMatchObject({ username: 'alice', email: 'alice@example.com', role: 'user' });
    expect(res.body.user).not.toHaveProperty('passwordHash');
  });

  it('rejects an attempt to self-assign the admin role', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ ...body, role: 'admin' });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(await User.countDocuments()).toBe(0);
  });

  it('rejects a duplicate username with 409', async () => {
    await request(app).post('/api/auth/register').send(body);
    const res = await request(app)
      .post('/api/auth/register')
      .send({ ...body, email: 'other@example.com' });
    expect(res.status).toBe(409);
  });

  it.each([
    ['a 7-character password', { password: 'short12' }],
    ['an invalid email', { email: 'not-an-email' }],
    ['a username with spaces', { username: 'bad name' }],
  ])('rejects %s', async (_label, patch) => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ ...body, ...patch });
    expect(res.status).toBe(400);
  });
});

describe('POST /api/auth/login', () => {
  it('returns a token for valid credentials', async () => {
    const { password, user } = await createUser();
    const res = await request(app).post('/api/auth/login').send({ email: user.email, password });
    expect(res.status).toBe(200);
    expect(res.body.token).toEqual(expect.any(String));
  });

  it('returns 401 for a wrong password', async () => {
    const { user } = await createUser();
    const res = await request(app).post('/api/auth/login').send({ email: user.email, password: 'wrong-password' });
    expect(res.status).toBe(401);
  });
});

describe('GET /api/auth/me', () => {
  it('requires a token', async () => {
    const res = await request(app).get('/api/auth/me');
    expect(res.status).toBe(401);
  });

  it('returns the current user', async () => {
    const { token, user } = await createUser();
    const res = await request(app).get('/api/auth/me').set(authHeader(token));
    expect(res.status).toBe(200);
    expect(res.body.username).toBe(user.username);
  });

  it('rejects the token of a user that was deleted', async () => {
    const { token, user } = await createUser();
    await User.deleteOne({ _id: user.id });
    const res = await request(app).get('/api/auth/me').set(authHeader(token));
    expect(res.status).toBe(401);
  });
});

describe('username uniqueness', () => {
  it('treats usernames case-insensitively so one user cannot impersonate another', async () => {
    await request(app).post('/api/auth/register').send(body);
    const res = await request(app)
      .post('/api/auth/register')
      .send({ ...body, username: 'ALICE', email: 'impostor@example.com' });
    expect(res.status).toBe(409);
  });
});

describe('register validation details', () => {
  it('rejects a password made only of spaces', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ ...body, password: '         ' });
    expect(res.status).toBe(400);
  });

  it('rejects a duplicate email with 409', async () => {
    await request(app).post('/api/auth/register').send(body);
    const res = await request(app)
      .post('/api/auth/register')
      .send({ ...body, username: 'someone_else' });
    expect(res.status).toBe(409);
  });

  it('returns 401 for an unknown email at login', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: 'nobody@example.com', password: 'password123' });
    expect(res.status).toBe(401);
    expect(res.body.error.message).toBe('Invalid email or password');
  });
});

describe('token edge cases over HTTP', () => {
  it('returns 401 (not 400) for a token whose subject is not a user id', async () => {
    const token = jwt.sign({ sub: 'abc' }, process.env.JWT_SECRET!);
    expect((await request(app).get('/api/auth/me').set(authHeader(token))).status).toBe(401);
  });

  it('returns 401 for an expired token', async () => {
    const { user } = await createUser();
    const token = jwt.sign({ sub: user.id }, process.env.JWT_SECRET!, { expiresIn: -10 });
    expect((await request(app).get('/api/auth/me').set(authHeader(token))).status).toBe(401);
  });
});
