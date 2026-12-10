import { parseEnv } from '../../src/config/env';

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

  it.each(['1h', '15m', '7d', '3600', '2 days'])('accepts JWT_EXPIRES_IN=%p', (value) => {
    expect(parseEnv({ ...valid, JWT_EXPIRES_IN: value }).JWT_EXPIRES_IN).toBe(value);
  });

  it.each(['1hr', 'forever', ''])('rejects JWT_EXPIRES_IN=%p at startup', (value) => {
    expect(() => parseEnv({ ...valid, JWT_EXPIRES_IN: value })).toThrow(/JWT_EXPIRES_IN/);
  });

  it('names every missing variable', () => {
    expect(() => parseEnv({})).toThrow(/MONGODB_URI.*JWT_SECRET|JWT_SECRET.*MONGODB_URI/);
  });
});
