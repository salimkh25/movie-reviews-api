import { hashPassword, verifyPassword } from '../../src/modules/auth/password';

describe('password hashing', () => {
  it('verifies the right password and rejects a wrong one', async () => {
    const hash = await hashPassword('secret123');
    expect(hash).not.toBe('secret123');
    expect(await verifyPassword('secret123', hash)).toBe(true);
    expect(await verifyPassword('wrong-pass', hash)).toBe(false);
  });

  it('rejects the right 72 bytes followed by anything else (bcrypt alone would ignore the extra part)', async () => {
    const password = 'א'.repeat(36); // 72 bytes
    const hash = await hashPassword(password);
    expect(await verifyPassword(password, hash)).toBe(true);
    expect(await verifyPassword(password + 'WRONG', hash)).toBe(false);
  });
});
