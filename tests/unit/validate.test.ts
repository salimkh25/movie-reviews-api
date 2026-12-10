import { Types } from 'mongoose';
import { z } from 'zod';
import { validate, objectIdParam } from '../../src/middlewares/validate';
import { AppError } from '../../src/utils/AppError';
import { mockReq, mockRes } from '../helpers/http';

describe('validate middleware', () => {
  it('rejects a malformed ObjectId param with 400 INVALID_ID', () => {
    const next = jest.fn();
    validate({ params: objectIdParam('id') })(mockReq({ params: { id: '123' } }), mockRes(), next);
    const err = next.mock.calls[0][0];
    expect(err).toBeInstanceOf(AppError);
    expect(err.status).toBe(400);
    expect(err.code).toBe('INVALID_ID');
  });

  it('accepts a valid ObjectId and exposes it on req.valid.params', () => {
    const id = new Types.ObjectId().toString();
    const req = mockReq({ params: { id } });
    const next = jest.fn();
    validate({ params: objectIdParam('id') })(req, mockRes(), next);
    expect(next).toHaveBeenCalledWith();
    expect(req.valid.params.id).toBe(id);
  });

  it('replaces req.body with the parsed body and exposes parsed query', () => {
    const req = mockReq({ body: { name: '  x  ' }, query: { n: '5' } as any });
    const next = jest.fn();
    validate({
      body: z.object({ name: z.string().trim() }),
      query: z.object({ n: z.coerce.number() }),
    })(req, mockRes(), next);
    expect(next).toHaveBeenCalledWith();
    expect(req.body).toEqual({ name: 'x' });
    expect(req.valid.query).toEqual({ n: 5 });
  });

  it('passes a ZodError to next when the body is invalid', () => {
    const next = jest.fn();
    validate({ body: z.object({ name: z.string() }).strict() })(
      mockReq({ body: { name: 'a', role: 'admin' } }),
      mockRes(),
      next,
    );
    expect(next.mock.calls[0][0]).toBeInstanceOf(z.ZodError);
  });
});
