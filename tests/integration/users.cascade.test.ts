import { getMovieById } from '../../src/modules/movies/movies.service';
import { Review } from '../../src/modules/reviews/review.model';
import { deleteUser } from '../../src/modules/users/users.service';
import { User } from '../../src/modules/users/user.model';
import { useTestDb } from '../helpers/db';
import { createUser, seedMovie, seedReview } from '../helpers/factories';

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
    expect(await User.findById(a.user.id)).toBeNull();
  });
});

it('deletes the account before cleaning up reviews, so a failed cleanup never leaves a live account with its reviews wiped', async () => {
  const admin = await createUser({ role: 'admin' });
  const target = await createUser();
  const movie = await seedMovie(target.actor);
  await seedReview(movie.id, target.actor, 6);
  const spy = jest.spyOn(Review, 'deleteMany').mockRejectedValueOnce(new Error('db down'));
  await expect(deleteUser(admin.actor, target.user.id)).rejects.toThrow('db down');
  spy.mockRestore();
  expect(await User.findById(target.user.id)).toBeNull();
});

it('answers 404 to the second of two simultaneous deletions of the same user', async () => {
  const admin = await createUser({ role: 'admin' });
  const target = await createUser();
  const results = await Promise.allSettled([
    deleteUser(admin.actor, target.user.id),
    deleteUser(admin.actor, target.user.id),
  ]);
  const failed = results.filter((r) => r.status === 'rejected');
  expect(failed).toHaveLength(1);
  expect(failed[0].reason).toMatchObject({ status: 404 });
});
