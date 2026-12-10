import 'dotenv/config';
import { z } from 'zod';

// Formats accepted by jsonwebtoken's expiresIn: seconds ("3600") or a number with a unit ("1h", "7d", "2 days").
const DURATION = /^\d+(\s*(ms|s|m|h|d|w|y|seconds?|minutes?|hours?|days?|weeks?|years?))?$/i;

const envSchema = z.object({
  NODE_ENV: z.string().default('development'),
  PORT: z.coerce.number().int().positive().default(3000),
  MONGODB_URI: z.string().min(1),
  JWT_SECRET: z.string().min(32, 'JWT_SECRET must be at least 32 characters (use a long random string)'),
  JWT_EXPIRES_IN: z.string().regex(DURATION, 'JWT_EXPIRES_IN must look like 3600, 15m, 1h or 7d').default('1h'),
  /** Max login/register requests per client IP per 15 minutes. */
  AUTH_RATE_LIMIT: z.coerce.number().int().positive().default(20),
  /** "*" or a comma-separated list of allowed browser origins. */
  CORS_ORIGIN: z.string().default('*'),
  ADMIN_USERNAME: z.string().optional(),
  ADMIN_EMAIL: z.string().optional(),
  ADMIN_PASSWORD: z.string().optional(),
});

export type Env = z.infer<typeof envSchema>;

export function parseEnv(source: Record<string, string | undefined>): Env {
  const parsed = envSchema.safeParse(source);
  if (!parsed.success) {
    const problems = parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ');
    throw new Error(`Invalid environment configuration (${problems}). See .env.example`);
  }
  return parsed.data;
}

export const env = parseEnv(process.env);
