import { MongoMemoryServer } from 'mongodb-memory-server';

/** One in-memory MongoDB for the whole run; each test file gets its own database on it. */
export default async function globalSetup(): Promise<void> {
  const mongo = await MongoMemoryServer.create();
  (globalThis as any).__MONGO__ = mongo;
  process.env.MONGO_TEST_URI = mongo.getUri();
}
