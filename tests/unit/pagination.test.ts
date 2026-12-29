import { paginationSchema, toPaginated } from '../../src/utils/pagination';

describe('pagination', () => {
  it('defaults to page 1, limit 20', () => {
    expect(paginationSchema.parse({})).toEqual({ page: 1, limit: 20 });
  });
  it('coerces strings from the query string', () => {
    expect(paginationSchema.parse({ page: '2', limit: '5' })).toEqual({ page: 2, limit: 5 });
  });
  it('rejects a limit above 100 and a page below 1', () => {
    expect(() => paginationSchema.parse({ limit: '500' })).toThrow();
    expect(() => paginationSchema.parse({ page: '0' })).toThrow();
  });
  it('rejects a page too large for MongoDB to skip to', () => {
    expect(paginationSchema.safeParse({ page: '100000' }).success).toBe(true);
    expect(paginationSchema.safeParse({ page: '100001' }).success).toBe(false);
  });
  it('computes totalPages', () => {
    expect(toPaginated([1, 2, 3], 45, 2, 20)).toEqual({
      data: [1, 2, 3],
      page: 2,
      limit: 20,
      total: 45,
      totalPages: 3,
    });
  });
});
