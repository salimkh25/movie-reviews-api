import { Types } from 'mongoose';
import { canModify } from '../../src/utils/permissions';

describe('canModify', () => {
  it('allows the owner', () => {
    expect(canModify({ id: 'a', role: 'user', username: 'a' }, 'a')).toBe(true);
  });
  it('denies another regular user', () => {
    expect(canModify({ id: 'a', role: 'user', username: 'a' }, 'b')).toBe(false);
  });
  it('allows an admin on anything', () => {
    expect(canModify({ id: 'a', role: 'admin', username: 'a' }, 'b')).toBe(true);
  });
  it('compares ObjectIds by value', () => {
    const id = new Types.ObjectId();
    expect(canModify({ id: id.toString(), role: 'user', username: 'a' }, id)).toBe(true);
  });
});
