import request from 'supertest';
import { createApp } from '../../src/app';
import { getMovieById } from '../../src/modules/movies/movies.service';
import { Review } from '../../src/modules/reviews/review.model';
import { deleteUser } from '../../src/modules/users/users.service';
import { useTestDb } from '../helpers/db';
import { authHeader, createUser, seedMovie, seedReview } from '../helpers/factories';

useTestDb();

describe('deleting a user', () => {
  it("removes the user's reviews, recalculates ratings and keeps their movies", async () => {
    const admin = await createUser({ role: 'admin' });
    const a = await createUser();
    const b = await createUser();
    const movie = await seedMovie(a.actor); // created by A
    await seedReview(movie.id, a.actor, 10);
    await seedReview(movie.id, b.actor, 4);
    expect((await getMovieById(movie.id)).averageRating).toBe(7);

    await deleteUser(admin.actor, a.user.id);

    const after = await getMovieById(movie.id); // still exists
    expect(after).toMatchObject({ reviewCount: 1, averageRating: 4 });
    expect(await Review.countDocuments({ user: a.user.id })).toBe(0);
    expect((await request(createApp()).get('/api/auth/me').set(authHeader(a.token))).status).toBe(401);
  });
});
