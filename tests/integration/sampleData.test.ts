import { login } from '../../src/modules/auth/auth.service';
import { Movie } from '../../src/modules/movies/movie.model';
import { Review } from '../../src/modules/reviews/review.model';
import { SAMPLE_PASSWORD, seedSampleData } from '../../src/seed/sampleData';
import { useTestDb } from '../helpers/db';

useTestDb();

describe('seedSampleData', () => {
  it('creates demo users, movies and reviews with correct stored ratings', async () => {
    const counts = await seedSampleData();
    expect(counts).toEqual({ users: 3, movies: 8, reviews: 15 });

    for (const movie of await Movie.find()) {
      const ratings = (await Review.find({ movie: movie._id })).map((r) => r.rating);
      expect(movie.reviewCount).toBe(ratings.length);
      const expected = ratings.length
        ? Math.round((ratings.reduce((a, b) => a + b, 0) / ratings.length) * 10) / 10
        : null;
      expect(movie.averageRating).toBe(expected);
    }
  });

  it('can be run twice (it replaces the previous demo data)', async () => {
    await seedSampleData();
    expect(await seedSampleData()).toEqual({ users: 3, movies: 8, reviews: 15 });
  });

  it('creates an admin and regular users that can log in', async () => {
    await seedSampleData();
    expect((await login({ email: 'admin_demo@example.com', password: SAMPLE_PASSWORD })).user.role).toBe('admin');
    expect((await login({ email: 'alice@example.com', password: SAMPLE_PASSWORD })).user.role).toBe('user');
  });
});
