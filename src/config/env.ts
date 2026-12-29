import 'dotenv/config';
import { z } from 'zod';

// Formats accepted for the token lifetime: seconds ("3600") or a number with a unit ("1h", "7d", "2 days").
const DURATION = /^\d+(\s*(ms|s|m|h|d|w|y|seconds?|minutes?|hours?|days?|weeks?|years?))?$/i;

const envSchema = z.object({
  NODE_ENV: z.string().default('development'),
  PORT: z.coerce.number().int().positive().max(65535).default(3000),
  MONGODB_URI: z.string().min(1),
  JWT_SECRET: z.string().min(32, 'JWT_SECRET must be at least 32 characters (use a long random string)'),
  // A bare number means seconds. jsonwebtoken reads a numeric *string* as milliseconds, so convert it to a number.
  JWT_EXPIRES_IN: z
    .string()
    .regex(DURATION, 'JWT_EXPIRES_IN must look like 3600, 15m, 1h or 7d')
    .default('1h')
    .transform((v) => (/^\d+$/.test(v) ? Number(v) : v)),
  /**
   * Express "trust proxy": false (default) or the number of proxies in front of the app.
   * true is refused: it trusts any X-Forwarded-For, so clients could fake their IP and dodge the rate limit.
   */
  TRUST_PROXY: z
    .string()
    .regex(/^(false|\d+)$/, 'TRUST_PROXY must be false or a number of proxies')
    .default('false')
    .transform((v) => (v === 'false' ? false : Number(v))),
  /** Max account requests (see authLimiter in auth.routes.ts) per client IP per 15 minutes. */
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
