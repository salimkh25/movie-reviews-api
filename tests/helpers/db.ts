import mongoose from 'mongoose';
import { randomUUID } from 'crypto';

/** Connects to a fresh database on the shared in-memory server (see globalSetup.ts). */
export async function startTestDb(): Promise<void> {
  const uri = process.env.MONGO_TEST_URI;
  if (!uri) throw new Error('MONGO_TEST_URI is not set; run tests through jest so globalSetup starts MongoDB');
  await mongoose.connect(uri, { dbName: `test_${randomUUID().replace(/-/g, '')}` });
  // Build every model's indexes (unique constraints) before tests rely on them.
  await Promise.all(Object.values(mongoose.models).map((m) => m.init()));
}

export async function clearTestDb(): Promise<void> {
  const collections = await mongoose.connection.db!.collections();
  await Promise.all(collections.map((c) => c.deleteMany({})));
}

export async function stopTestDb(): Promise<void> {
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
}

/**
 * Registers lifecycle hooks for a suite that needs MongoDB.
 * Pass { clearBetweenTests: false } for read-only suites that seed once in beforeAll.
 */
export function useTestDb({ clearBetweenTests = true } = {}): void {
  beforeAll(startTestDb);
  if (clearBetweenTests) afterEach(clearTestDb);
  afterAll(stopTestDb);
}
