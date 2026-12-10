import { createReviewSchema, updateReviewSchema } from '../../src/modules/reviews/reviews.schemas';

const valid = { rating: 8, text: 'Great movie.' };

describe('review schemas', () => {
  it('accepts a valid review and trims text', () => {
    expect(createReviewSchema.parse({ ...valid, text: '  ok  ' }).text).toBe('ok');
  });

  it.each([
    ['rating 0', { rating: 0 }],
    ['rating 11', { rating: 11 }],
    ['a fractional rating', { rating: 7.5 }],
    ['whitespace-only text', { text: '   ' }],
    ['text over 2000 characters', { text: 'x'.repeat(2001) }],
    ['a user field', { user: '64b7f0c2a1b2c3d4e5f60718' }],
    ['a movie field', { movie: '64b7f0c2a1b2c3d4e5f60718' }],
  ])('rejects %s', (_label, patch) => {
    expect(createReviewSchema.safeParse({ ...valid, ...patch }).success).toBe(false);
  });

  it('requires at least one field on update', () => {
    expect(updateReviewSchema.safeParse({}).success).toBe(false);
    expect(updateReviewSchema.safeParse({ rating: 3 }).success).toBe(true);
  });
});
