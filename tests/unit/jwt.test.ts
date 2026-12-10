import jwt from 'jsonwebtoken';
import { signToken, verifyToken } from '../../src/modules/auth/jwt';
import { AppError } from '../../src/utils/AppError';

const id = '64b7f0c2a1b2c3d4e5f60718';

function expect401(fn: () => unknown) {
  try {
    fn();
    throw new Error('expected verifyToken to throw');
  } catch (err) {
    expect(err).toBeInstanceOf(AppError);
    expect((err as AppError).status).toBe(401);
  }
}

describe('JWT helpers', () => {
  it('round-trips the user id in sub', () => {
    expect(verifyToken(signToken(id)).sub).toBe(id);
  });
  it('rejects a token signed with another secret', () => {
    expect401(() => verifyToken(jwt.sign({ sub: id }, 'other-secret')));
  });
  it('rejects an expired token', () => {
    expect401(() => verifyToken(jwt.sign({ sub: id }, process.env.JWT_SECRET!, { expiresIn: -10 })));
  });
  it('rejects garbage', () => {
    expect401(() => verifyToken('garbage'));
  });
});

it('rejects a token whose subject is not a valid user id', () => {
  expect401(() => verifyToken(jwt.sign({ sub: 'not-an-object-id' }, process.env.JWT_SECRET!)));
});
