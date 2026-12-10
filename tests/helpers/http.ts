import type { Request, Response } from 'express';

export interface MockResponse {
  statusCode: number;
  body: any;
  status(code: number): MockResponse;
  json(body: unknown): MockResponse;
}

export function mockRes(): MockResponse & Response {
  const res: MockResponse = {
    statusCode: 200,
    body: undefined,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(body) {
      this.body = body;
      return this;
    },
  };
  return res as MockResponse & Response;
}

export function mockReq(overrides: Partial<Request> = {}): Request {
  return { headers: {}, body: {}, query: {}, params: {}, ...overrides } as unknown as Request;
}
