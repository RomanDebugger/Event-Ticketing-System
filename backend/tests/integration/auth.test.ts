import { UserRole, type PrismaClient } from '@prisma/client';
import bcrypt from 'bcrypt';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app';
import { createTestPrismaClient, resetTestDatabase } from '../helpers/test-db';

const TEST_JWT_SECRET = 'test-jwt-secret-that-is-at-least-32-characters-long';

describe('Auth API (/api/auth/register & /api/auth/login)', () => {
  let prisma: PrismaClient;

  beforeAll(async () => {
    prisma = createTestPrismaClient();
    await prisma.$connect();
  });

  beforeEach(async () => {
    await resetTestDatabase(prisma);
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  function buildApp() {
    return createApp({
      corsOrigin: 'http://localhost:5173',
      prisma,
      jwtSecret: TEST_JWT_SECRET,
      jwtExpiresIn: '1h',
      bcryptSaltRounds: 4
    });
  }

  describe('POST /api/auth/register', () => {
    it('registers a new user with USER role, hashes password, and omits passwordHash', async () => {
      const app = buildApp();

      const response = await request(app).post('/api/auth/register').send({
        name: '  Alice Example  ',
        email: '  Alice@Example.COM ',
        password: 'StrongPassword123'
      });

      expect(response.status).toBe(201);
      expect(response.body).toEqual({
        user: {
          id: expect.any(String),
          name: 'Alice Example',
          email: 'alice@example.com',
          role: 'USER',
          createdAt: expect.any(String)
        }
      });
      expect(response.body.user.passwordHash).toBeUndefined();
      expect(JSON.stringify(response.body)).not.toContain('StrongPassword123');

      const storedUser = await prisma.user.findUnique({
        where: { email: 'alice@example.com' }
      });
      expect(storedUser).not.toBeNull();
      expect(storedUser!.role).toBe(UserRole.USER);
      expect(storedUser!.passwordHash).not.toBe('StrongPassword123');
      expect(await bcrypt.compare('StrongPassword123', storedUser!.passwordHash)).toBe(true);
    });

    it('rejects duplicate email registration (case-insensitive) with 409', async () => {
      const app = buildApp();

      await request(app).post('/api/auth/register').send({
        name: 'Alice',
        email: 'alice@example.com',
        password: 'StrongPassword123'
      });

      const duplicate = await request(app).post('/api/auth/register').send({
        name: 'Alice Again',
        email: 'ALICE@EXAMPLE.COM',
        password: 'AnotherPassword123'
      });

      expect(duplicate.status).toBe(409);
      expect(duplicate.body.error.code).toBe('EMAIL_ALREADY_EXISTS');
    });

    it('rejects attempts to supply a role (e.g. ADMIN) during registration', async () => {
      const app = buildApp();

      const response = await request(app).post('/api/auth/register').send({
        name: 'Mallory',
        email: 'mallory@example.com',
        password: 'StrongPassword123',
        role: 'ADMIN'
      });

      expect(response.status).toBe(400);
      expect(response.body.error.code).toBe('VALIDATION_ERROR');

      const stored = await prisma.user.findUnique({
        where: { email: 'mallory@example.com' }
      });
      expect(stored).toBeNull();
    });

    it('rejects invalid registration payloads with 400', async () => {
      const app = buildApp();

      const response = await request(app).post('/api/auth/register').send({
        name: '',
        email: 'not-an-email',
        password: 'short'
      });

      expect(response.status).toBe(400);
      expect(response.body.error.code).toBe('VALIDATION_ERROR');
    });
  });

  describe('POST /api/auth/login', () => {
    beforeEach(async () => {
      const passwordHash = await bcrypt.hash('CorrectPassword123', 4);
      await prisma.user.create({
        data: {
          name: 'Bob User',
          email: 'bob@example.com',
          passwordHash,
          role: UserRole.USER
        }
      });
    });

    it('logs in with valid credentials (case-insensitive email) and returns JWT without passwordHash', async () => {
      const app = buildApp();

      const response = await request(app).post('/api/auth/login').send({
        email: '  BOB@Example.com ',
        password: 'CorrectPassword123'
      });

      expect(response.status).toBe(200);
      expect(response.body).toEqual({
        token: expect.any(String),
        user: {
          id: expect.any(String),
          name: 'Bob User',
          email: 'bob@example.com',
          role: 'USER',
          createdAt: expect.any(String)
        }
      });
      expect(response.body.user.passwordHash).toBeUndefined();
    });

    it('rejects incorrect password and unknown email with identical 401 response', async () => {
      const app = buildApp();

      const wrongPass = await request(app).post('/api/auth/login').send({
        email: 'bob@example.com',
        password: 'WrongPassword123'
      });

      const unknownEmail = await request(app).post('/api/auth/login').send({
        email: 'nobody@example.com',
        password: 'CorrectPassword123'
      });

      expect(wrongPass.status).toBe(401);
      expect(unknownEmail.status).toBe(401);
      expect(wrongPass.body).toEqual(unknownEmail.body);
      expect(wrongPass.body.error.code).toBe('INVALID_CREDENTIALS');
    });
  });
});
