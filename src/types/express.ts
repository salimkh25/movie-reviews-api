/** Request augmentation shared by the whole app. Import this module (for its side effect) where `req.user`/`req.valid` are used. */
export type Role = 'user' | 'admin';

export interface AuthUser {
  id: string;
  role: Role;
  username: string;
}

/**
 * Values parsed by the `validate` middleware. They are typed at the point of use (each route's zod
 * schema guarantees the shape at runtime), hence `any` here.
 */
/* eslint-disable @typescript-eslint/no-explicit-any */
export interface ValidatedParts {
  body?: any;
  query?: any;
  params?: any;
}
/* eslint-enable @typescript-eslint/no-explicit-any */

declare module 'express-serve-static-core' {
  interface Request {
    user?: AuthUser;
    valid: ValidatedParts;
  }
}
