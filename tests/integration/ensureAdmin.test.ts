import { login, register } from '../../src/modules/auth/auth.service';
import { User } from '../../src/modules/users/user.model';
import { ensureAdmin } from '../../src/modules/users/users.service';
import { useTestDb } from '../helpers/db';

useTestDb();

const admin = { username: 'admin', email: 'admin@example.com', password: 'the-real-admin-pass' };

describe('ensureAdmin (seed:admin)', () => {
  it('creates the admin when missing', async () => {
    await ensureAdmin(admin);
    const { user } = await login({ email: admin.email, password: admin.password });
    expect(user.role).toBe('admin');
  });

  it("resets the password when promoting a pre-registered account, so a squatter can't become admin", async () => {
    await register({ username: 'squatter', email: admin.email, password: 'attacker-pass' });
    await ensureAdmin(admin);
    await expect(login({ email: admin.email, password: 'attacker-pass' })).rejects.toMatchObject({ status: 401 });
    const { user } = await login({ email: admin.email, password: admin.password });
    expect(user.role).toBe('admin');
    expect(user.username).toBe('admin'); // not the squatter's choice
  });

  it('is safe to run twice', async () => {
    await ensureAdmin(admin);
    await ensureAdmin(admin);
    expect(await User.countDocuments({ email: admin.email })).toBe(1);
  });
});

describe('ensureAdmin input checks', () => {
  it('rejects admin settings that a normal registration would reject', async () => {
    await expect(ensureAdmin({ ...admin, password: 'short' })).rejects.toThrow();
    await expect(ensureAdmin({ ...admin, username: 'bad name' })).rejects.toThrow();
  });

  it('explains the problem when the admin username belongs to a different email', async () => {
    await register({ username: 'admin', email: 'someone@example.com', password: 'password123' });
    await expect(ensureAdmin(admin)).rejects.toThrow(/username "admin" is already used/);
  });
});
