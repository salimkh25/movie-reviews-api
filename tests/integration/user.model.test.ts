import { User } from '../../src/modules/users/user.model';
import { useTestDb } from '../helpers/db';

useTestDb();
beforeAll(() => User.init());

const base = { username: 'alice', email: 'alice@example.com', passwordHash: 'hash' };

describe('User model', () => {
  it('serializes without _id, __v or passwordHash and defaults role to user', async () => {
    const json = (await User.create(base)).toJSON() as Record<string, unknown>;
    expect(json.id).toEqual(expect.any(String));
    expect(json).not.toHaveProperty('_id');
    expect(json).not.toHaveProperty('__v');
    expect(json).not.toHaveProperty('passwordHash');
    expect(json.role).toBe('user');
  });

  it('treats emails case-insensitively for uniqueness', async () => {
    await User.create({ ...base, email: 'A@x.com' });
    await expect(User.create({ ...base, username: 'bob', email: 'a@x.com' })).rejects.toMatchObject({ code: 11000 });
  });

  it('does not load passwordHash unless explicitly selected', async () => {
    const { id } = await User.create(base);
    expect((await User.findById(id))!.passwordHash).toBeUndefined();
    expect((await User.findById(id).select('+passwordHash'))!.passwordHash).toBe('hash');
  });
});
