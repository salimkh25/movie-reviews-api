import { createMovieSchema, updateMovieSchema } from '../../src/modules/movies/movies.schemas';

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
