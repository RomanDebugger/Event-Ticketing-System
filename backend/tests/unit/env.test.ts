import { describe, expect, it } from 'vitest';
import { parseEnv, parseSeedEnv } from '../../src/config/env';

describe('parseEnv', () => {
  const validRawEnv = {
    DATABASE_URL: 'postgresql://event_booking_app:secret@localhost:5432/event_booking_dev',
    JWT_SECRET: '12345678901234567890123456789012'
  };

  it('parses valid environment variables and applies defaults', () => {
    const parsed = parseEnv(validRawEnv);

    expect(parsed.NODE_ENV).toBe('development');
    expect(parsed.PORT).toBe(3000);
    expect(parsed.CORS_ORIGIN).toBe('http://localhost:5173');
    expect(parsed.JWT_EXPIRES_IN).toBe('1d');
    expect(parsed.BCRYPT_SALT_ROUNDS).toBe(10);
    expect(parsed.DATABASE_URL).toBe(validRawEnv.DATABASE_URL);
    expect(parsed.JWT_SECRET).toBe(validRawEnv.JWT_SECRET);
  });

  it('coerces PORT and BCRYPT_SALT_ROUNDS from strings', () => {
    const parsed = parseEnv({
      ...validRawEnv,
      NODE_ENV: 'test',
      PORT: '4000',
      BCRYPT_SALT_ROUNDS: '4',
      TEST_DATABASE_URL: 'postgresql://event_booking_app:secret@localhost:5432/event_booking_test'
    });

    expect(parsed.NODE_ENV).toBe('test');
    expect(parsed.PORT).toBe(4000);
    expect(parsed.BCRYPT_SALT_ROUNDS).toBe(4);
    expect(parsed.TEST_DATABASE_URL).toContain('event_booking_test');
  });

  it('rejects missing DATABASE_URL', () => {
    expect(() =>
      parseEnv({
        JWT_SECRET: validRawEnv.JWT_SECRET
      })
    ).toThrow(/DATABASE_URL/);
  });

  it('rejects non-postgres DATABASE_URL', () => {
    expect(() =>
      parseEnv({
        DATABASE_URL: 'file:./dev.db',
        JWT_SECRET: validRawEnv.JWT_SECRET
      })
    ).toThrow(/PostgreSQL/);
  });

  it('rejects JWT_SECRET shorter than 32 characters', () => {
    expect(() =>
      parseEnv({
        DATABASE_URL: validRawEnv.DATABASE_URL,
        JWT_SECRET: 'too-short'
      })
    ).toThrow(/JWT_SECRET/);
  });

  it('rejects invalid NODE_ENV values', () => {
    expect(() =>
      parseEnv({
        ...validRawEnv,
        NODE_ENV: 'staging'
      })
    ).toThrow(/NODE_ENV/);
  });
});

describe('parseSeedEnv', () => {
  it('parses and normalizes admin seed variables', () => {
    const parsed = parseSeedEnv({
      ADMIN_NAME: '  System Admin  ',
      ADMIN_EMAIL: '  Admin@Example.com ',
      ADMIN_PASSWORD: 'strong-admin-password'
    });

    expect(parsed.ADMIN_NAME).toBe('System Admin');
    expect(parsed.ADMIN_EMAIL).toBe('admin@example.com');
    expect(parsed.ADMIN_PASSWORD).toBe('strong-admin-password');
  });

  it('rejects missing or short ADMIN_PASSWORD', () => {
    expect(() =>
      parseSeedEnv({
        ADMIN_NAME: 'Admin',
        ADMIN_EMAIL: 'admin@example.com',
        ADMIN_PASSWORD: 'short'
      })
    ).toThrow(/ADMIN_PASSWORD/);
  });
});
