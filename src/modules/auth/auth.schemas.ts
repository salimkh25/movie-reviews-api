import { z } from 'zod';

/** Same rules wherever a new password is chosen. */
const newPassword = z
  .string()
  .min(8)
  .max(72)
  .refine((p) => p.trim().length > 0, 'Password cannot be only spaces');

export const registerSchema = z
  .object({
    username: z
      .string()
      .trim()
      .min(3)
      .max(30)
      .regex(/^[a-zA-Z0-9_]+$/, 'Only letters, digits and underscores'),
    email: z.string().trim().toLowerCase().email(),
    password: newPassword,
  })
  .strict();

export const loginSchema = z
  .object({
    email: z.string().trim().toLowerCase().email(),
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
