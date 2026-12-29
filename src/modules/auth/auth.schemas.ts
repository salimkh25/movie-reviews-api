import { z } from 'zod';
import { MAX_PASSWORD_BYTES } from './password';

/** 254 characters is the longest address email itself allows (RFC 5321). */
const email = z.string().trim().toLowerCase().max(254).email();

/** Same rules wherever a new password is chosen. */
const newPassword = z
  .string()
  .min(8)
  // bcrypt ignores everything after 72 bytes; a Hebrew letter is 2 bytes, so count bytes, not characters.
  .refine(
    (p) => Buffer.byteLength(p, 'utf8') <= MAX_PASSWORD_BYTES,
    'Password must be at most 72 bytes (about 36 Hebrew letters)',
  )
  .refine((p) => p.trim().length > 0, 'Password cannot be only spaces');

export const registerSchema = z
  .object({
    username: z
      .string()
      .trim()
      .min(3)
      .max(30)
      .regex(/^[a-zA-Z0-9_]+$/, 'Only letters, digits and underscores'),
    email,
    password: newPassword,
  })
  .strict();

export const loginSchema = z
  .object({
    email,
    password: z.string().min(1).max(72),
  })
  .strict();

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;

export const changePasswordSchema = z.object({ currentPassword: z.string().min(1).max(72), newPassword }).strict();

export const deleteAccountSchema = z.object({ password: z.string().min(1).max(72) }).strict();

export type ChangePasswordInput = z.infer<typeof changePasswordSchema>;

export const updateProfileSchema = registerSchema
  .pick({ username: true, email: true })
  .partial()
  .strict()
  .refine((v) => Object.keys(v).length > 0, { message: 'Provide username and/or email' });

export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;
