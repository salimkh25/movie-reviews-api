import { listMovies } from '../../src/modules/movies/movies.service';
import { movieQuerySchema } from '../../src/modules/movies/movies.schemas';
import { useTestDb } from '../helpers/db';
import { createUser } from '../helpers/factories';
import { seedSearchMovies } from '../helpers/searchFixtures';

// Read-only suite: seed once instead of before every test.
useTestDb({ clearBetweenTests: false });
beforeAll(async () => seedSearchMovies((await createUser()).actor));

const titles = async (query: Record<string, unknown>) =>
  (await listMovies(movieQuerySchema.parse(query))).data.map((m) => m.title).sort();

describe('listMovies', () => {
  it('searches title as a case-insensitive substring', async () => {
    expect(await titles({ title: 'matrix' })).toEqual(['Matrix Reloaded', 'The Matrix']);
  });
  it('filters by genre', async () => {
    expect(await titles({ genre: 'Crime' })).toEqual(['Heat']);
  });
  it('filters by actor', async () => {
    expect(await titles({ actor: 'keanu' })).toEqual(['The Matrix']);
  });
  it('filters by director', async () => {
    expect(await titles({ director: 'nolan' })).toEqual(['Inception']);
  });
  it('filters by exact year', async () => {
    expect(await titles({ year: '2010' })).toEqual(['Inception']);
  });
  it('filters by minimum rating', async () => {
    expect(await titles({ minRating: '8' })).toEqual(['Inception', 'The Matrix']);
  });
  it('sorts by rating descending', async () => {
    const page = await listMovies(movieQuerySchema.parse({ sort: '-averageRating' }));
    expect(page.data.map((m) => m.title)).toEqual(['Inception', 'The Matrix', 'Matrix Reloaded', 'Heat']);
  });
  it('paginates', async () => {
    const page = await listMovies(movieQuerySchema.parse({ limit: '2', page: '2', sort: 'title' }));
    expect(page).toMatchObject({ total: 4, totalPages: 2, page: 2, limit: 2 });
    // Sorted by title: Heat, Inception | Matrix Reloaded, The Matrix
    expect(page.data.map((m) => m.title)).toEqual(['Matrix Reloaded', 'The Matrix']);
  });
  it('treats regex metacharacters literally', async () => {
    expect(await titles({ title: '(' })).toEqual([]);
    expect(await titles({ title: '.*' })).toEqual([]);
  });
});

describe('rating sort with unrated movies', () => {
  it('puts unrated movies last when sorting by rating ascending', async () => {
    const page = await listMovies(movieQuerySchema.parse({ sort: 'averageRating' }));
    expect(page.data.map((m) => m.title)).toEqual(['Matrix Reloaded', 'The Matrix', 'Inception', 'Heat']);
  });

  it('puts unrated movies last when sorting by rating descending', async () => {
    const page = await listMovies(movieQuerySchema.parse({ sort: '-averageRating', limit: '2', page: '2' }));
    expect(page.data.map((m) => m.title)).toEqual(['Matrix Reloaded', 'Heat']);
    expect(page.total).toBe(4);
  });

  it('sorts by review count', async () => {
    const page = await listMovies(movieQuerySchema.parse({ sort: '-reviewCount' }));
    expect(page.data.map((m) => m.title)).toEqual(['Matrix Reloaded', 'The Matrix', 'Inception', 'Heat']);
  });

  it('filters by a year range', async () => {
    expect(await titles({ yearFrom: '1995', yearTo: '2000' })).toEqual(['Heat', 'The Matrix']);
  });
});
