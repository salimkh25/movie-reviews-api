import { Types } from 'mongoose';
import { Movie } from '../../src/modules/movies/movie.model';
import { deleteMovie, getMovieById } from '../../src/modules/movies/movies.service';
import { Review } from '../../src/modules/reviews/review.model';
import { User } from '../../src/modules/users/user.model';
import {
  createReview,
  deleteReview,
  getReviewById,
  listReviewsForMovie,
  updateReview,
} from '../../src/modules/reviews/reviews.service';
import { useTestDb } from '../helpers/db';
import { createUser, seedMovie, seedReview } from '../helpers/factories';

useTestDb();
beforeAll(() => Review.init());

const stats = async (movieId: string) => {
  const { reviewCount, averageRating } = await getMovieById(movieId);
  return { reviewCount, averageRating };
};

describe('review rating aggregates', () => {
  it('keeps reviewCount and averageRating in sync through create, update and delete', async () => {
    const [a, b, c] = await Promise.all([createUser(), createUser(), createUser()]);
    const movie = await seedMovie(a.actor);

    await seedReview(movie.id, a.actor, 8);
    const r9 = await seedReview(movie.id, b.actor, 9);
    const r6 = await seedReview(movie.id, c.actor, 6);
    expect(await stats(movie.id)).toEqual({ reviewCount: 3, averageRating: 7.7 });

    await updateReview(r6.id, { rating: 10 }, c.actor);
    expect(await stats(movie.id)).toEqual({ reviewCount: 3, averageRating: 9 });

    await deleteReview(r9.id, b.actor);
    expect(await stats(movie.id)).toEqual({ reviewCount: 2, averageRating: 9 });
  });

  it('resets to zero when the last review is deleted', async () => {
    const { actor } = await createUser();
    const movie = await seedMovie(actor);
    const review = await seedReview(movie.id, actor, 7);
    await deleteReview(review.id, actor);
    expect(await stats(movie.id)).toEqual({ reviewCount: 0, averageRating: null });
  });
});

describe('review rules', () => {
  it('allows only one review per user per movie', async () => {
    const { actor } = await createUser();
    const movie = await seedMovie(actor);
    await seedReview(movie.id, actor, 7);
    await expect(seedReview(movie.id, actor, 9)).rejects.toMatchObject({ status: 409 });
    expect(await stats(movie.id)).toEqual({ reviewCount: 1, averageRating: 7 });
  });

  it('returns 404 when reviewing a missing movie', async () => {
    const { actor } = await createUser();
    await expect(seedReview(new Types.ObjectId().toString(), actor, 5)).rejects.toMatchObject({ status: 404 });
  });

  it("lets an admin delete but not edit another user's review", async () => {
    const author = await createUser();
    const admin = await createUser({ role: 'admin' });
    const movie = await seedMovie(author.actor);
    const review = await seedReview(movie.id, author.actor, 5);
    await expect(updateReview(review.id, { text: 'edited by admin' }, admin.actor)).rejects.toMatchObject({ status: 403 });
    await deleteReview(review.id, admin.actor);
    await expect(getReviewById(review.id)).rejects.toMatchObject({ status: 404 });
  });

  it('forbids another user from deleting a review', async () => {
    const author = await createUser();
    const other = await createUser();
    const movie = await seedMovie(author.actor);
    const review = await seedReview(movie.id, author.actor, 5);
    await expect(deleteReview(review.id, other.actor)).rejects.toMatchObject({ status: 403 });
  });

  it("deletes a movie's reviews when the movie is deleted", async () => {
    const { actor } = await createUser();
    const other = await createUser();
    const movie = await seedMovie(actor);
    await seedReview(movie.id, actor, 5);
    await seedReview(movie.id, other.actor, 6);
    await deleteMovie(movie.id, actor);
    expect(await Review.countDocuments({ movie: movie.id })).toBe(0);
  });
});

describe('listReviewsForMovie', () => {
  it('lists newest first with the author username but not their email', async () => {
    const a = await createUser();
    const b = await createUser();
    const movie = await seedMovie(a.actor);
    await seedReview(movie.id, a.actor, 5, 'first');
    await seedReview(movie.id, b.actor, 6, 'second');
    const page = await listReviewsForMovie(movie.id, { page: 1, limit: 20 });
    expect(page.total).toBe(2);
    expect(page.data.map((r) => r.text)).toEqual(['second', 'first']);
    expect(page.data[0].user).toEqual({ id: b.user.id, username: b.user.username });
    expect(page.data[0].movie).toBe(movie.id);
  });

  it('returns 404 for a missing movie', async () => {
    await expect(listReviewsForMovie(new Types.ObjectId().toString(), { page: 1, limit: 20 })).rejects.toMatchObject({ status: 404 });
  });
});

it('stores rating aggregates on the movie document itself', async () => {
  const { actor } = await createUser();
  const movie = await seedMovie(actor);
  await createReview(movie.id, { rating: 4, text: 'meh' }, actor);
  const raw = await Movie.findById(movie.id).lean();
  expect(raw).toMatchObject({ reviewCount: 1, averageRating: 4 });
});

describe('review edge cases', () => {
  it('shows an author whose account vanished as a null id, not the string "null"', async () => {
    const { actor, user } = await createUser();
    const movie = await seedMovie(actor);
    const review = await seedReview(movie.id, actor, 5);
    await User.deleteOne({ _id: user.id }); // bypasses the cascade on purpose
    expect((await getReviewById(review.id)).user).toEqual({ id: null, username: '[deleted]' });
  });

  it('does not recalculate the movie rating when only the text changes', async () => {
    const { actor } = await createUser();
    const movie = await seedMovie(actor);
    const review = await seedReview(movie.id, actor, 5);
    const aggregate = jest.spyOn(Review, 'aggregate');
    await updateReview(review.id, { text: 'Changed my wording.' }, actor);
    expect(aggregate).not.toHaveBeenCalled();
    aggregate.mockRestore();
  });
});
