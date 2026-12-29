import { createMovieSchema, movieQuerySchema, updateMovieSchema } from '../../src/modules/movies/movies.schemas';

const valid = {
  title: '  The Matrix  ',
  releaseYear: 1999,
  genres: ['Sci-Fi', 'Action'],
  director: 'Lana Wachowski',
  actors: ['Keanu Reeves'],
  description: 'A hacker learns the truth.',
};
const currentYear = new Date().getFullYear();

describe('movie schemas', () => {
  it('accepts a valid movie and trims the title', () => {
    expect(createMovieSchema.parse(valid).title).toBe('The Matrix');
  });

  it('defaults actors and description', () => {
    const { actors, description, ...minimal } = valid;
    expect(createMovieSchema.parse(minimal)).toMatchObject({ actors: [], description: '' });
  });

  it.each([
    ['a year before cinema', { releaseYear: 1800 }],
    ['a year too far in the future', { releaseYear: currentYear + 6 }],
    ['a non-integer year', { releaseYear: 1999.5 }],
    ['no genres', { genres: [] }],
    ['an unknown genre', { genres: ['Bollywood'] }],
    ['an empty title', { title: '   ' }],
    ['a server-owned field (reviewCount)', { reviewCount: 5 }],
    ['a server-owned field (createdBy)', { createdBy: '64b7f0c2a1b2c3d4e5f60718' }],
  ])('rejects %s', (_label, patch) => {
    expect(createMovieSchema.safeParse({ ...valid, ...patch }).success).toBe(false);
  });

  it('requires at least one field on update', () => {
    expect(updateMovieSchema.safeParse({}).success).toBe(false);
    expect(updateMovieSchema.safeParse({ title: 'New' }).success).toBe(true);
  });
});

describe('movie query schema', () => {
  it.each([
    ['minRating', ''],
    ['minRating', ' '],
    ['year', ''],
    ['page', ''],
    ['yearFrom', 'abc'],
  ])('rejects %s=%p instead of treating it as 0', (key, value) => {
    expect(movieQuerySchema.safeParse({ [key]: value }).success).toBe(false);
  });

  it('accepts a year range and rejects an inverted one', () => {
    expect(movieQuerySchema.parse({ yearFrom: '1990', yearTo: '2000' })).toMatchObject({
      yearFrom: 1990,
      yearTo: 2000,
    });
    expect(movieQuerySchema.safeParse({ yearFrom: '2001', yearTo: '2000' }).success).toBe(false);
  });

  it('allows sorting by review count', () => {
    expect(movieQuerySchema.parse({ sort: '-reviewCount' }).sort).toBe('-reviewCount');
  });
});

describe('movie schema details', () => {
  it('rejects duplicate genres', () => {
    expect(createMovieSchema.safeParse({ ...valid, genres: ['Action', 'Action'] }).success).toBe(false);
  });

  it('reports the current maximum year in the error message, not the one from startup', () => {
    jest.useFakeTimers().setSystemTime(new Date('2040-06-01'));
    try {
      const result = createMovieSchema.safeParse({ ...valid, releaseYear: 2046 });
      expect(result.success).toBe(false);
      expect(JSON.stringify(result.error!.issues)).toContain('2045');
      expect(createMovieSchema.safeParse({ ...valid, releaseYear: 2045 }).success).toBe(true);
    } finally {
      jest.useRealTimers();
    }
  });
});

it('rejects combining an exact year with a year range instead of silently ignoring one', () => {
  expect(movieQuerySchema.safeParse({ year: '2000', yearFrom: '2010' }).success).toBe(false);
  expect(movieQuerySchema.safeParse({ year: '2000', yearTo: '2010' }).success).toBe(false);
});

it('rejects listing the same actor twice', () => {
  expect(createMovieSchema.safeParse({ ...valid, actors: ['Keanu Reeves', 'Keanu Reeves '] }).success).toBe(false);
});
