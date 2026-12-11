import { Types } from 'mongoose';
import { movieQuerySchema } from '../../src/modules/movies/movies.schemas';
import {
  createMovie,
  deleteMovie,
  getMovieById,
  listMovies,
  updateMovie,
} from '../../src/modules/movies/movies.service';
import { useTestDb } from '../helpers/db';
import { createUser, movieInput, seedMovie } from '../helpers/factories';

useTestDb();

describe('movies service', () => {
  it('records the creator and starts with no reviews', async () => {
    const { actor } = await createUser();
    const movie = await createMovie(movieInput(), actor);
    expect(movie).toMatchObject({ createdBy: actor.id, reviewCount: 0, averageRating: null });
  });

  it('rejects a duplicate title + year with 409', async () => {
    const { actor } = await createUser();
    await createMovie(movieInput({ title: 'Heat', releaseYear: 1995 }), actor);
    await expect(createMovie(movieInput({ title: 'Heat', releaseYear: 1995 }), actor)).rejects.toMatchObject({
      code: 11000,
    });
  });

  it('forbids a non-owner from editing and leaves the movie unchanged', async () => {
    const owner = await createUser();
    const other = await createUser();
    const movie = await seedMovie(owner.actor, { title: 'Original' });
    await expect(updateMovie(movie.id, { title: 'Hacked' }, other.actor)).rejects.toMatchObject({ status: 403 });
    expect((await getMovieById(movie.id)).title).toBe('Original');
  });

  it('lets the owner and an admin edit', async () => {
    const owner = await createUser();
    const admin = await createUser({ role: 'admin' });
    const movie = await seedMovie(owner.actor);
    expect((await updateMovie(movie.id, { title: 'By owner' }, owner.actor)).title).toBe('By owner');
    expect((await updateMovie(movie.id, { releaseYear: 2001 }, admin.actor)).releaseYear).toBe(2001);
  });

  it('returns 404 for missing movies', async () => {
    const { actor } = await createUser();
    const missing = new Types.ObjectId().toString();
    await expect(getMovieById(missing)).rejects.toMatchObject({ status: 404 });
    await expect(deleteMovie(missing, actor)).rejects.toMatchObject({ status: 404 });
  });

  it('forbids a non-owner from deleting', async () => {
    const owner = await createUser();
    const other = await createUser();
    const movie = await seedMovie(owner.actor);
    await expect(deleteMovie(movie.id, other.actor)).rejects.toMatchObject({ status: 403 });
  });
});

it('treats titles case-insensitively when checking for duplicates', async () => {
  const { actor } = await createUser();
  await createMovie(movieInput({ title: 'The Matrix', releaseYear: 1999 }), actor);
  await expect(createMovie(movieInput({ title: 'the matrix', releaseYear: 1999 }), actor)).rejects.toMatchObject({
    code: 11000,
  });
});

it('sorts titles alphabetically regardless of letter case', async () => {
  const { actor } = await createUser();
  await seedMovie(actor, { title: 'Zebra' });
  await seedMovie(actor, { title: 'apple' });
  const page = await listMovies(movieQuerySchema.parse({ sort: 'title' }));
  expect(page.data.map((m) => m.title)).toEqual(['apple', 'Zebra']);
});
