import { getCurrentUser, login, register } from '../../src/modules/auth/auth.service';
import { verifyToken } from '../../src/modules/auth/jwt';
import { useTestDb } from '../helpers/db';

useTestDb();

const input = { username: 'alice', email: 'Alice@Example.com', password: 'password123' };

describe('auth service', () => {
  it('registers a regular user and returns a token for them', async () => {
    const { user, token } = await register(input);
    expect(user.role).toBe('user');
    expect(user.email).toBe('alice@example.com');
    expect(verifyToken(token).sub).toBe(user.id);
  });

  it('logs in with a case-insensitive email', async () => {
    const { user } = await register(input);
    const res = await login({ email: 'ALICE@example.com', password: 'password123' });
    expect(res.user.id).toBe(user.id);
  });

  it('gives the same 401 for a wrong password and an unknown email', async () => {
    await register(input);
    const expected = { status: 401, message: 'Invalid email or password' };
    await expect(login({ email: input.email, password: 'wrong-password' })).rejects.toMatchObject(expected);
    await expect(login({ email: 'nobody@example.com', password: 'password123' })).rejects.toMatchObject(expected);
  });
});

it('runs a password comparison even for an unknown email, so timing does not reveal registered emails', async () => {
  const passwordModule = jest.requireActual('../../src/modules/auth/password');
  const spy = jest.spyOn(passwordModule, 'verifyPassword');
  await expect(login({ email: 'nobody@example.com', password: 'password123' })).rejects.toMatchObject({ status: 401 });
  expect(spy).toHaveBeenCalledTimes(1);
  spy.mockRestore();
});

it('answers 401 when the account vanished after the token check', async () => {
  await expect(getCurrentUser('64b7f0c2a1b2c3d4e5f60718')).rejects.toMatchObject({ status: 401 });
});
