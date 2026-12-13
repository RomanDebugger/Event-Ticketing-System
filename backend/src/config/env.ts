import dotenv from 'dotenv';
import { z } from 'zod';

const postgresUrlSchema = z
  .string({ required_error: 'DATABASE_URL is required.' })
  .min(1, 'DATABASE_URL is required.')
  .refine(
    (value) => value.startsWith('postgresql://') || value.startsWith('postgres://'),
    'Connection string must be a valid PostgreSQL URL.'
  );

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(3000),
  CORS_ORIGIN: z.string().min(1).default('http://localhost:5173'),
  DATABASE_URL: postgresUrlSchema,
  TEST_DATABASE_URL: postgresUrlSchema.optional(),
  JWT_SECRET: z
    .string({ required_error: 'JWT_SECRET is required.' })
    .min(32, 'JWT_SECRET must be at least 32 characters long.'),
  JWT_EXPIRES_IN: z.string().min(1).default('1d'),
  BCRYPT_SALT_ROUNDS: z.coerce.number().int().min(4).max(15).default(10)
});

const seedEnvSchema = z.object({
  ADMIN_NAME: z.string().trim().min(1, 'ADMIN_NAME is required.'),
  ADMIN_EMAIL: z
    .string()
    .trim()
    .toLowerCase()
    .email('ADMIN_EMAIL must be a valid email address.'),
  ADMIN_PASSWORD: z
    .string({ required_error: 'ADMIN_PASSWORD is required.' })
    .min(8, 'ADMIN_PASSWORD must be at least 8 characters long.'),
  BCRYPT_SALT_ROUNDS: z.coerce.number().int().min(4).max(15).default(10)
});

export type AppEnv = z.infer<typeof envSchema>;
export type SeedEnv = z.infer<typeof seedEnvSchema>;

function formatValidationError(prefix: string, error: z.ZodError): Error {
  const details = error.issues
    .map((issue) => `${issue.path.join('.') || 'value'}: ${issue.message}`)
    .join('; ');
  return new Error(`${prefix}: ${details}`);
}

export function parseEnv(rawEnv: Record<string, string | undefined>): AppEnv {
  const result = envSchema.safeParse(rawEnv);
  if (!result.success) {
    throw formatValidationError('Invalid environment configuration', result.error);
  }
  return result.data;
}

export function parseSeedEnv(rawEnv: Record<string, string | undefined>): SeedEnv {
  const result = seedEnvSchema.safeParse(rawEnv);
  if (!result.success) {
    throw formatValidationError('Invalid seed environment configuration', result.error);
  }
  return result.data;
}

let cachedEnv: AppEnv | undefined;

export function getEnv(): AppEnv {
  if (!cachedEnv) {
    dotenv.config();
    cachedEnv = parseEnv(process.env);
  }
  return cachedEnv;
}
