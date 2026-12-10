import { buildMovieFilter } from '../../src/modules/movies/movies.service';

const base = { page: 1, limit: 20, sort: '-createdAt' as const };

describe('buildMovieFilter', () => {
  it('returns an empty filter when no criteria are given', () => {
    expect(buildMovieFilter(base)).toEqual({});
  });

  it('escapes regex metacharacters in text filters', () => {
    expect(buildMovieFilter({ ...base, title: 'a.b' })).toEqual({ title: { $regex: 'a\\.b', $options: 'i' } });
  });

  it('maps exact-match and range filters to their fields', () => {
    expect(buildMovieFilter({ ...base, genre: 'Crime', year: 1995, minRating: 7 })).toEqual({
      genres: 'Crime',
      releaseYear: 1995,
      averageRating: { $gte: 7 },
    });
  });

  it('matches actor and director as case-insensitive substrings', () => {
    expect(buildMovieFilter({ ...base, actor: 'keanu', director: 'nolan' })).toEqual({
      actors: { $regex: 'keanu', $options: 'i' },
      director: { $regex: 'nolan', $options: 'i' },
    });
  });
});

it('builds an inclusive year range', () => {
  expect(buildMovieFilter({ ...base, yearFrom: 1990, yearTo: 2000 })).toEqual({
    releaseYear: { $gte: 1990, $lte: 2000 },
  });
});
