process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test-secret-that-is-at-least-32-characters-long';
process.env.MONGODB_URI = process.env.MONGODB_URI ?? 'mongodb://127.0.0.1:27017/unused-in-tests';
// Tests register many users from one IP; the limiter itself is tested with its own app instance.
process.env.AUTH_RATE_LIMIT = '100000';
