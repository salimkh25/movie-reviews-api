import { env } from './config/env';
import { connectDb } from './config/db';
import { createApp } from './app';

async function main(): Promise<void> {
  await connectDb(env.MONGODB_URI);
  const app = createApp();
  app.listen(env.PORT, () => {
    console.log(`Movie Reviews API listening on http://localhost:${env.PORT}`);
    console.log(`Swagger UI: http://localhost:${env.PORT}/api-docs`);
  });
}

main().catch((err) => {
  console.error('Failed to start server', err);
  process.exit(1);
});
