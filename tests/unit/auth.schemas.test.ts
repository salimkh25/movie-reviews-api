import { changePasswordSchema, registerSchema } from '../../src/modules/auth/auth.schemas';

const valid = { username: 'alice', email: 'alice@example.com', password: 'password123' };

// bcrypt only reads the first 72 *bytes*. A Hebrew letter is 2 bytes in UTF-8, so 39 characters can be 75 bytes.
const hebrew75Bytes = 'א'.repeat(36) + 'XYZ';
const hebrew72Bytes = 'א'.repeat(36);

describe('password length is measured in bytes (the bcrypt limit)', () => {
  it('rejects a password under 72 characters but over 72 bytes', () => {
    expect(hebrew75Bytes.length).toBeLessThan(72);
    expect(registerSchema.safeParse({ ...valid, password: hebrew75Bytes }).success).toBe(false);
    expect(changePasswordSchema.safeParse({ currentPassword: 'x', newPassword: hebrew75Bytes }).success).toBe(false);
  });

  it('accepts a non-English password of exactly 72 bytes', () => {
    expect(registerSchema.safeParse({ ...valid, password: hebrew72Bytes }).success).toBe(true);
  });

  it('still accepts a 72-character ASCII password', () => {
    expect(registerSchema.safeParse({ ...valid, password: 'a'.repeat(72) }).success).toBe(true);
  });
});
