import { escapeRegex } from '../../src/utils/escapeRegex';

it('escapes regex metacharacters so they match literally', () => {
  expect(escapeRegex('a.*(b')).toBe('a\\.\\*\\(b');
  expect(new RegExp(escapeRegex('.*')).test('abc')).toBe(false);
});
