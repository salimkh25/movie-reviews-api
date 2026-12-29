import bcrypt from 'bcryptjs';

const COST = 10;
/** bcrypt ignores everything after this many bytes. */
export const MAX_PASSWORD_BYTES = 72;

export function hashPassword(plain: string): Promise<string> {
  return bcrypt.hash(plain, COST);
}

export async function verifyPassword(plain: string, hash: string): Promise<boolean> {
  const matches = await bcrypt.compare(plain, hash);
  // Without the length check, the right 72 bytes followed by any extra text would match.
  return matches && Buffer.byteLength(plain, 'utf8') <= MAX_PASSWORD_BYTES;
}
