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
  let shuttingDown = false;
  const shutdown = (signal: string) => {
    if (shuttingDown) return; // a second signal (e.g. SIGINT then SIGTERM) must not start another shutdown
    shuttingDown = true;
    console.log(`${signal} received, shutting down...`);
    const force = setTimeout(() => process.exit(1), 10_000).unref();
    server.close(async () => {
      try {
        await disconnectDb();
        clearTimeout(force);
        process.exit(0);
      } catch (err) {
        console.error('Error while closing the database connection', err);
        process.exit(1);
      }
    });
    // Idle keep-alive connections (e.g. an open Swagger UI tab) would otherwise hold server.close() open.
    server.closeIdleConnections();
  };
  process.once('SIGINT', () => shutdown('SIGINT'));
  process.once('SIGTERM', () => shutdown('SIGTERM'));
}

main().catch((err) => {
  console.error('Failed to start server', err);
  process.exit(1);
});
