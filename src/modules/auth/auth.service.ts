import { notFound, unauthorized } from '../../utils/AppError';
import { User, toPublicUser, type PublicUser } from '../users/user.model';
import { hashPassword, verifyPassword } from './password';
import { signToken } from './jwt';
import type { LoginInput, RegisterInput } from './auth.schemas';

export interface AuthResult {
  user: PublicUser;
  token: string;
}

export async function register(input: RegisterInput): Promise<AuthResult> {
  const passwordHash = await hashPassword(input.password);
  const doc = await User.create({
    username: input.username,
    email: input.email.toLowerCase(),
    passwordHash,
  });
  return { user: toPublicUser(doc), token: signToken(doc.id) };
}

export async function login(input: LoginInput): Promise<AuthResult> {
  const doc = await User.findOne({ email: input.email.toLowerCase() }).select('+passwordHash');
  // Same error for unknown email and wrong password, so the API does not reveal which emails exist.
  if (!doc || !(await verifyPassword(input.password, doc.passwordHash))) {
    throw unauthorized('Invalid email or password');
  }
  return { user: toPublicUser(doc), token: signToken(doc.id) };
}

export async function getCurrentUser(userId: string): Promise<PublicUser> {
  const doc = await User.findById(userId);
  if (!doc) throw notFound('User not found');
  return toPublicUser(doc);
}
