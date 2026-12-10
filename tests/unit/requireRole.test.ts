import { requireRole } from '../../src/middlewares/requireRole';
import { mockReq, mockRes } from '../helpers/http';

describe('requireRole', () => {
  it('forbids a user without the role', () => {
    const next = jest.fn();
    requireRole('admin')(mockReq({ user: { id: 'a', role: 'user', username: 'a' } }), mockRes(), next);
    expect(next.mock.calls[0][0]).toMatchObject({ status: 403, code: 'FORBIDDEN' });
  });
  it('lets a user with the role through', () => {
    const next = jest.fn();
    requireRole('admin')(mockReq({ user: { id: 'a', role: 'admin', username: 'a' } }), mockRes(), next);
    expect(next).toHaveBeenCalledWith();
  });
  it('treats a missing user as unauthenticated', () => {
    const next = jest.fn();
    requireRole('admin')(mockReq(), mockRes(), next);
    expect(next.mock.calls[0][0]).toMatchObject({ status: 401 });
  });
});
