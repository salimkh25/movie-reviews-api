/**
 * Creates the first admin from ADMIN_USERNAME / ADMIN_EMAIL / ADMIN_PASSWORD, or promotes the
 * account with that email (resetting its password to ADMIN_PASSWORD). Safe to run more than once.
 */
import { env } from '../src/config/env';
import { connectDb, disconnectDb } from '../src/config/db';
import { User } from '../src/modules/users/user.model';
import { ensureAdmin } from '../src/modules/users/users.service';

async function main(): Promise<void> {
  const { ADMIN_USERNAME, ADMIN_EMAIL, ADMIN_PASSWORD } = env;
  if (!ADMIN_USERNAME || !ADMIN_EMAIL || !ADMIN_PASSWORD) {
    throw new Error('Set ADMIN_USERNAME, ADMIN_EMAIL and ADMIN_PASSWORD in .env');
  }
  await connectDb(env.MONGODB_URI);
  await User.init();
  const result = await ensureAdmin({ username: ADMIN_USERNAME, email: ADMIN_EMAIL, password: ADMIN_PASSWORD });
  console.log(`${result === 'created' ? 'Created' : 'Promoted'} admin ${ADMIN_EMAIL.toLowerCase()}`);
  await disconnectDb();
}

main().catch(async (err) => {
  console.error(err);
  await disconnectDb();
  process.exit(1);
});
