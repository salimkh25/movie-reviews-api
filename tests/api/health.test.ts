import request from 'supertest';
import { createApp } from '../../src/app';
import { useTestDb } from '../helpers/db';

const app = createApp();

describe('health and unknown routes', () => {
  it('GET /api/health returns 503 while the database is disconnected', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(503);
    expect(res.body).toEqual({ status: 'unavailable' });
  });

  it('unknown route returns a NOT_FOUND error body', async () => {
    const res = await request(app).get('/api/does-not-exist');
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('NOT_FOUND');
  });
});

describe('health with a database', () => {
  useTestDb();

  it('GET /api/health returns ok', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: 'ok' });
  });
});
