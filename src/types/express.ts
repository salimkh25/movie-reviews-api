/** Request augmentation shared by the whole app. Import this module (for its side effect) where `req.user`/`req.valid` are used. */
export type Role = 'user' | 'admin';

export interface AuthUser {
  id: string;
  role: Role;
  username: string;
}

export interface ValidatedParts {
  body?: any;
  query?: any;
  params?: any;
}

declare module 'express-serve-static-core' {
  interface Request {
    user?: AuthUser;
    valid: ValidatedParts;
  }
}
