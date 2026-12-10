import { env } from './config/env';
import { connectDb, disconnectDb } from './config/db';
import { createApp } from './app';

async function main(): Promise<void> {
  await connectDb(env.MONGODB_URI);
  const server = createApp().listen(env.PORT, () => {
    console.log(`Movie Reviews API listening on http://localhost:${env.PORT}`);
    console.log(`Swagger UI: http://localhost:${env.PORT}/api-docs`);
  });

  // Graceful shutdown: stop accepting connections, let in-flight requests finish, then close MongoDB.
  const shutdown = (signal: string) => {
    console.log(`${signal} received, shutting down...`);
    const force = setTimeout(() => process.exit(1), 10_000).unref();
    server.close(async () => {
      await disconnectDb();
      clearTimeout(force);
      process.exit(0);
    });
  };
  process.once('SIGINT', () => shutdown('SIGINT'));
  process.once('SIGTERM', () => shutdown('SIGTERM'));
}

main().catch((err) => {
  console.error('Failed to start server', err);
  process.exit(1);
});
