import mongoose from 'mongoose';
import { z } from 'zod';
import { errorHandler } from '../../src/middlewares/errorHandler';
import { AppError } from '../../src/utils/AppError';
import { mockReq, mockRes } from '../helpers/http';

function run(err: unknown) {
  const res = mockRes();
  errorHandler(err, mockReq(), res, jest.fn());
  return res;
}

describe('errorHandler', () => {
  it('serializes an AppError with its status and code', () => {
    const res = run(new AppError(403, 'FORBIDDEN', 'x'));
    expect(res.statusCode).toBe(403);
    expect(res.body).toEqual({ error: { code: 'FORBIDDEN', message: 'x' } });
  });

  it('maps a ZodError to 400 VALIDATION_ERROR with path/message details', () => {
    const result = z.object({ name: z.string() }).safeParse({ name: 1 });
    const res = run(result.success ? null : result.error);
    expect(res.statusCode).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(res.body.error.details).toEqual([{ path: 'name', message: expect.any(String) }]);
  });

  it('maps a mongoose CastError to 400 INVALID_ID', () => {
    const res = run(new mongoose.Error.CastError('ObjectId', '123', '_id'));
    expect(res.statusCode).toBe(400);
    expect(res.body.error.code).toBe('INVALID_ID');
  });

  it('maps a duplicate key error to 409 CONFLICT naming the field', () => {
    const res = run({ code: 11000, keyValue: { email: 'a@b.c' } });
    expect(res.statusCode).toBe(409);
    expect(res.body.error.code).toBe('CONFLICT');
    expect(res.body.error.message).toContain('email');
  });

  it('maps a malformed JSON body to 400 VALIDATION_ERROR', () => {
    const err = Object.assign(new SyntaxError('Unexpected token'), { type: 'entity.parse.failed', status: 400 });
    const res = run(err);
    expect(res.statusCode).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('maps an oversized body to 413 PAYLOAD_TOO_LARGE', () => {
    const res = run(Object.assign(new Error('too large'), { type: 'entity.too.large', status: 413 }));
    expect(res.statusCode).toBe(413);
    expect(res.body.error.code).toBe('PAYLOAD_TOO_LARGE');
  });

  it('keeps other client errors from body parsing as 4xx instead of 500', () => {
    const res = run(
      Object.assign(new Error('unsupported content encoding "br2"'), {
        status: 415,
        expose: true,
        type: 'encoding.unsupported',
      }),
    );
    expect(res.statusCode).toBe(415);
  });

  it('hides internal error details behind 500 INTERNAL_ERROR', () => {
    const res = run(new Error('boom'));
    expect(res.statusCode).toBe(500);
    expect(res.body.error.code).toBe('INTERNAL_ERROR');
    expect(JSON.stringify(res.body)).not.toContain('boom');
    expect(res.body.error.stack).toBeUndefined();
  });
});
