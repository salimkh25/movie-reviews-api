import { Types } from 'mongoose';
import { authenticate } from '../../src/middlewares/authenticate';
import { signToken } from '../../src/modules/auth/jwt';
import { User } from '../../src/modules/users/user.model';
import { mockReq, mockRes } from '../helpers/http';

const id = new Types.ObjectId().toString();

/** Fakes User.findById(...).lean() so no database is needed. */
function stubFindById(result: unknown) {
  return jest.spyOn(User, 'findById').mockReturnValue({ lean: () => Promise.resolve(result) } as any);
}

async function run(authorization?: string) {
  const req = mockReq({ headers: authorization ? { authorization } : {} });
  const next = jest.fn();
  await authenticate(req, mockRes(), next);
  return { req, next };
}

afterEach(() => jest.restoreAllMocks());

describe('authenticate middleware', () => {
  it('rejects a request without an Authorization header', async () => {
    const { next } = await run();
    expect(next.mock.calls[0][0]).toMatchObject({ status: 401, code: 'UNAUTHORIZED' });
  });

  it('rejects a header without the Bearer scheme', async () => {
    const { next } = await run(`Token ${signToken(id)}`);
    expect(next.mock.calls[0][0]).toMatchObject({ status: 401 });
  });

  it('accepts the Bearer scheme case-insensitively', async () => {
    stubFindById({ _id: new Types.ObjectId(id), role: 'user', username: 'alice', tokenVersion: 0 });
    const { next } = await run(`bearer ${signToken(id)}`);
    expect(next).toHaveBeenCalledWith();
  });

  it('rejects trailing garbage after the token', async () => {
    stubFindById({ _id: new Types.ObjectId(id), role: 'user', username: 'alice', tokenVersion: 0 });
    const { next } = await run(`Bearer ${signToken(id)} junk`);
    expect(next.mock.calls[0][0]).toMatchObject({ status: 401 });
  });

  it('rejects a valid token whose user no longer exists', async () => {
    stubFindById(null);
    const { next } = await run(`Bearer ${signToken(id)}`);
    expect(next.mock.calls[0][0]).toMatchObject({ status: 401 });
  });

  it('attaches the user loaded from the database', async () => {
    stubFindById({ _id: new Types.ObjectId(id), role: 'admin', username: 'alice' });
    const { req, next } = await run(`Bearer ${signToken(id)}`);
    expect(next).toHaveBeenCalledWith();
    expect(req.user).toEqual({ id, role: 'admin', username: 'alice' });
  });
});
