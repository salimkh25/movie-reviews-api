import { register } from '../../src/modules/auth/auth.service';
import { User, type PublicUser } from '../../src/modules/users/user.model';
import type { AuthUser, Role } from '../../src/types/express';

let counter = 0;

export interface CreatedUser {
  user: PublicUser;
  token: string;
  password: string;
  /** The same user in the shape services receive as `actor`. */
  actor: AuthUser;
}

export async function createUser(
  overrides: Partial<{ username: string; email: string; password: string; role: Role }> = {},
): Promise<CreatedUser> {
  counter += 1;
  const password = overrides.password ?? 'password123';
  const { user, token } = await register({
    username: overrides.username ?? `user_${counter}`,
    email: overrides.email ?? `user${counter}@example.com`,
    password,
  });
  if (overrides.role && overrides.role !== 'user') {
    await User.updateOne({ _id: user.id }, { role: overrides.role });
    user.role = overrides.role;
  }
  return { user, token, password, actor: { id: user.id, role: user.role, username: user.username } };
}

export function authHeader(token: string): { Authorization: string } {
  return { Authorization: `Bearer ${token}` };
}
