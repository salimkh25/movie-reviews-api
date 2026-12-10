/**
 * Creates the first admin from ADMIN_USERNAME / ADMIN_EMAIL / ADMIN_PASSWORD,
 * or promotes that user if it already exists. Safe to run more than once.
 */
import { env } from '../src/config/env';
import { connectDb, disconnectDb } from '../src/config/db';
import { User } from '../src/modules/users/user.model';
import { hashPassword } from '../src/modules/auth/password';

async function main(): Promise<void> {
  const { ADMIN_USERNAME, ADMIN_EMAIL, ADMIN_PASSWORD } = env;
  if (!ADMIN_USERNAME || !ADMIN_EMAIL || !ADMIN_PASSWORD) {
    throw new Error('Set ADMIN_USERNAME, ADMIN_EMAIL and ADMIN_PASSWORD in .env');
  }
  await connectDb(env.MONGODB_URI);
  const email = ADMIN_EMAIL.toLowerCase();
  const existing = await User.findOne({ email });
  if (existing) {
    existing.role = 'admin';
    await existing.save();
    console.log(`Promoted existing user ${email} to admin`);
  } else {
    await User.create({ username: ADMIN_USERNAME, email, passwordHash: await hashPassword(ADMIN_PASSWORD), role: 'admin' });
    console.log(`Created admin ${email}`);
  }
  await disconnectDb();
}

main().catch(async (err) => {
  console.error(err);
  await disconnectDb();
  process.exit(1);
});
