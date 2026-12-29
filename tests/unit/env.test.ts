import jwt from 'jsonwebtoken';
import { parseEnv } from '../../src/config/env';
import { signToken } from '../../src/modules/auth/jwt';

const valid = {
  MONGODB_URI: 'mongodb://127.0.0.1:27017/x',
  JWT_SECRET: 'a'.repeat(32),
};

describe('parseEnv', () => {
  it('applies defaults', () => {
    expect(parseEnv(valid)).toMatchObject({ PORT: 3000, JWT_EXPIRES_IN: '1h', AUTH_RATE_LIMIT: 20, CORS_ORIGIN: '*' });
  });

  it('rejects a JWT secret shorter than 32 characters', () => {
    expect(() => parseEnv({ ...valid, JWT_SECRET: 'short-secret' })).toThrow(/JWT_SECRET/);
  });

  it.each(['1h', '15m', '7d', '2 days'])('accepts JWT_EXPIRES_IN=%p', (value) => {
    expect(parseEnv({ ...valid, JWT_EXPIRES_IN: value }).JWT_EXPIRES_IN).toBe(value);
  });

  it('turns a plain number of seconds into a number, so jsonwebtoken reads it as seconds (a string would be milliseconds)', () => {
    expect(parseEnv({ ...valid, JWT_EXPIRES_IN: '3600' }).JWT_EXPIRES_IN).toBe(3600);
  });

  it('parses TRUST_PROXY as false or a number of proxies', () => {
    expect(parseEnv(valid).TRUST_PROXY).toBe(false);
    expect(parseEnv({ ...valid, TRUST_PROXY: '1' }).TRUST_PROXY).toBe(1);
  });

  it('rejects TRUST_PROXY=true, which would let clients fake their IP and dodge the rate limit', () => {
    expect(() => parseEnv({ ...valid, TRUST_PROXY: 'true' })).toThrow(/TRUST_PROXY/);
  });

  it('rejects a PORT above 65535', () => {
    expect(parseEnv({ ...valid, PORT: '65535' }).PORT).toBe(65535);
    expect(() => parseEnv({ ...valid, PORT: '65536' })).toThrow(/PORT/);
  });

  it.each(['1hr', 'forever', ''])('rejects JWT_EXPIRES_IN=%p at startup', (value) => {
    expect(() => parseEnv({ ...valid, JWT_EXPIRES_IN: value })).toThrow(/JWT_EXPIRES_IN/);
  });

  it('names every missing variable', () => {
    expect(() => parseEnv({})).toThrow(/MONGODB_URI.*JWT_SECRET|JWT_SECRET.*MONGODB_URI/);
  });
});

it('issues tokens that live for the configured time (default 1h)', () => {
  const { iat, exp } = jwt.decode(signToken('64b7f0c2a1b2c3d4e5f60718')) as { iat: number; exp: number };
  expect(exp - iat).toBe(3600);
});
