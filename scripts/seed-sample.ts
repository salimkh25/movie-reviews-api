/**
 * Loads demo data (see src/seed/sampleData.ts). WIPES users, movies and reviews first,
 * and refuses to run with NODE_ENV=production.
 */
import mongoose from 'mongoose';
import { env } from '../src/config/env';
import { connectDb, disconnectDb } from '../src/config/db';
import { User } from '../src/modules/users/user.model';
import { Movie } from '../src/modules/movies/movie.model';
import { Review } from '../src/modules/reviews/review.model';
import { listMovies } from '../src/modules/movies/movies.service';
import { SAMPLE_PASSWORD, seedSampleData } from '../src/seed/sampleData';

async function main(): Promise<void> {
  if (env.NODE_ENV === 'production') throw new Error('seed:sample refuses to run with NODE_ENV=production');
  await connectDb(env.MONGODB_URI);
  await Promise.all([User.init(), Movie.init(), Review.init()]);
  console.log(`Seeding ${mongoose.connection.name} (existing users, movies and reviews will be deleted)...`);

  const counts = await seedSampleData();
  console.log(`Created ${counts.users} users, ${counts.movies} movies, ${counts.reviews} reviews.`);
  console.log(
    `Log in as admin_demo@example.com, alice@example.com or bob@example.com with password "${SAMPLE_PASSWORD}".`,
  );
  const top = await listMovies({ page: 1, limit: 3, sort: '-averageRating' });
  console.log(
    'Top rated:',
    top.data.map((m) => `${m.title} (${m.averageRating}, ${m.reviewCount} reviews)`).join('; '),
  );
  await disconnectDb();
}

main().catch(async (err) => {
  console.error(err);
  await disconnectDb();
  process.exit(1);
});
