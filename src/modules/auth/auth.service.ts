import type { AuthUser } from '../../types/express';
import { badRequest, unauthorized } from '../../utils/AppError';
import { removeUserAndReviews } from '../users/users.service';
import { User, toPublicUser, type PublicUser } from '../users/user.model';
import { hashPassword, verifyPassword } from './password';
import { signToken } from './jwt';
import type { ChangePasswordInput, LoginInput, RegisterInput, UpdateProfileInput } from './auth.schemas';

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
  return { user: toPublicUser(doc), token: signToken(doc.id, doc.tokenVersion) };
}

// A real cost-10 bcrypt hash (of a throwaway string), compared against when the email is unknown,
// so both failure paths do the same bcrypt work from the very first request.
const DUMMY_HASH = '$2b$10$7HXp/gTx.vgnhygHLuZ7EOv0/gtrbUjBeA8GqEg11bwWFaQTrVu06';

export async function login(input: LoginInput): Promise<AuthResult> {
  const doc = await User.findOne({ email: input.email.toLowerCase() }).select('+passwordHash');
  // Same error (and same bcrypt work) for an unknown email and a wrong password,
  // so neither the message nor the timing reveals which emails are registered.
  const valid = await verifyPassword(input.password, doc?.passwordHash ?? DUMMY_HASH);
  if (!doc || !valid) throw unauthorized('Invalid email or password');
  return { user: toPublicUser(doc), token: signToken(doc.id, doc.tokenVersion) };
}

export async function getCurrentUser(userId: string): Promise<PublicUser> {
  const doc = await User.findById(userId);
  if (!doc) throw unauthorized('User no longer exists');
  return toPublicUser(doc);
}

async function findWithPassword(userId: string) {
  const doc = await User.findById(userId).select('+passwordHash');
  if (!doc) throw unauthorized('User no longer exists');
  return doc;
}

/** Changes the password and revokes every token issued before; returns a fresh token. */
export async function changePassword(userId: string, input: ChangePasswordInput): Promise<AuthResult> {
  const doc = await findWithPassword(userId);
  if (!(await verifyPassword(input.currentPassword, doc.passwordHash)))
    throw unauthorized('Current password is incorrect');
  // $inc is atomic, so a concurrent logout or password change can't be lost.
  const updated = await User.findByIdAndUpdate(
    userId,
    { $set: { passwordHash: await hashPassword(input.newPassword) }, $inc: { tokenVersion: 1 } },
    { new: true },
  );
  if (!updated) throw unauthorized('User no longer exists');
  return { user: toPublicUser(updated), token: signToken(updated.id, updated.tokenVersion) };
}

/** Logs the user out everywhere by revoking all of their current tokens. */
export async function logout(userId: string): Promise<void> {
  await User.updateOne({ _id: userId }, { $inc: { tokenVersion: 1 } });
}

/** Lets a user delete their own account (with its reviews) after confirming the password. */
export async function deleteOwnAccount(actor: AuthUser, password: string): Promise<void> {
  if (actor.role === 'admin') throw badRequest('Admins cannot delete their own account');
  const doc = await findWithPassword(actor.id);
  if (!(await verifyPassword(password, doc.passwordHash))) throw unauthorized('Password is incorrect');
  await removeUserAndReviews(actor.id);
}

/** Updates the caller's username and/or email. A taken username or email returns 409 (unique indexes). */
export async function updateProfile(userId: string, input: UpdateProfileInput): Promise<PublicUser> {
  const doc = await User.findByIdAndUpdate(userId, { $set: input }, { new: true, runValidators: true });
  if (!doc) throw unauthorized('User no longer exists');
  return toPublicUser(doc);
}
