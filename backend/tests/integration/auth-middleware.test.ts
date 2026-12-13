import { UserRole, type PrismaClient } from '@prisma/client';
import bcrypt from 'bcrypt';
import express from 'express';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { authenticate } from '../../src/middleware/authenticate';
import { authorize } from '../../src/middleware/authorize';
import { errorHandler, notFoundHandler } from '../../src/middleware/error-handler';
import { createTestPrismaClient, resetTestDatabase } from '../helpers/test-db';

const TEST_JWT_SECRET = 'test-jwt-secret-that-is-at-least-32-characters-long';

describe('Authentication and Authorization middleware', () => {
  let prisma: PrismaClient;
  let regularUserId: string;
  let adminUserId: string;

  beforeAll(async () => {
    prisma = createTestPrismaClient();
    await prisma.$connect();
  });

  beforeEach(async () => {
    await resetTestDatabase(prisma);
    const passwordHash = await bcrypt.hash('Password123!', 4);

    const regularUser = await prisma.user.create({
      data: {
        name: 'Regular User',
        email: 'user@example.com',
        passwordHash,
        role: UserRole.USER
      }
    });

    const adminUser = await prisma.user.create({
      data: {
        name: 'Admin User',
        email: 'admin@example.com',
        passwordHash,
        role: UserRole.ADMIN
      }
    });

    regularUserId = regularUser.id;
    adminUserId = adminUser.id;
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  function buildProtectedTestApp() {
    const app = express();
    app.use(express.json());

    const requireAuth = authenticate(prisma, TEST_JWT_SECRET);

    app.get('/protected/user', requireAuth, (req, res) => {
      res.status(200).json({ user: req.user });
    });

    app.get(
      '/protected/admin',
      requireAuth,
      authorize(UserRole.ADMIN),
      (req, res) => {
        res.status(200).json({ user: req.user });
      }
    );

    app.use(notFoundHandler);
    app.use(errorHandler);
    return app;
  }

  it('rejects requests without an Authorization header with 401', async () => {
    const app = buildProtectedTestApp();
    const response = await request(app).get('/protected/user');

    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe('UNAUTHORIZED');
  });

  it('rejects malformed Authorization headers with 401', async () => {
    const app = buildProtectedTestApp();

    const basicHeader = await request(app)
      .get('/protected/user')
      .set('Authorization', 'Basic abc123');
    expect(basicHeader.status).toBe(401);

    const emptyBearer = await request(app)
      .get('/protected/user')
      .set('Authorization', 'Bearer   ');
    expect(emptyBearer.status).toBe(401);

    const garbageToken = await request(app)
      .get('/protected/user')
      .set('Authorization', 'Bearer not.a.jwt');
    expect(garbageToken.status).toBe(401);
  });

  it('rejects JWT signed with a wrong secret with 401', async () => {
    const app = buildProtectedTestApp();
    const forgedToken = jwt.sign(
      { sub: regularUserId, role: UserRole.ADMIN },
      'wrong-secret-that-is-at-least-32-characters-long',
      { expiresIn: '1h' }
    );

    const response = await request(app)
      .get('/protected/user')
      .set('Authorization', `Bearer ${forgedToken}`);

    expect(response.status).toBe(401);
  });

  it('rejects expired JWT with 401', async () => {
    const app = buildProtectedTestApp();
    const expiredToken = jwt.sign(
      { sub: regularUserId, role: UserRole.USER },
      TEST_JWT_SECRET,
      { expiresIn: -10 }
    );

    const response = await request(app)
      .get('/protected/user')
      .set('Authorization', `Bearer ${expiredToken}`);

    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe('TOKEN_EXPIRED');
  });

  it('resolves authoritative user role from DB and ignores forged role claim in token', async () => {
    const app = buildProtectedTestApp();
    const tokenWithEscalatedClaim = jwt.sign(
      { sub: regularUserId, role: UserRole.ADMIN },
      TEST_JWT_SECRET,
      { expiresIn: '1h' }
    );

    const userRouteRes = await request(app)
      .get('/protected/user')
      .set('Authorization', `Bearer ${tokenWithEscalatedClaim}`);
    expect(userRouteRes.status).toBe(200);
    expect(userRouteRes.body.user.role).toBe(UserRole.USER);

    const adminRouteRes = await request(app)
      .get('/protected/admin')
      .set('Authorization', `Bearer ${tokenWithEscalatedClaim}`);
    expect(adminRouteRes.status).toBe(403);
    expect(adminRouteRes.body.error.code).toBe('FORBIDDEN');
  });

  it('allows authenticated USER to access protected user routes and denies admin routes with 403', async () => {
    const app = buildProtectedTestApp();
    const userToken = jwt.sign(
      { sub: regularUserId, role: UserRole.USER },
      TEST_JWT_SECRET,
      { expiresIn: '1h' }
    );

    const userRes = await request(app)
      .get('/protected/user')
      .set('Authorization', `Bearer ${userToken}`);
    expect(userRes.status).toBe(200);
    expect(userRes.body.user).toEqual({
      id: regularUserId,
      name: 'Regular User',
      email: 'user@example.com',
      role: 'USER'
    });

    const adminRes = await request(app)
      .get('/protected/admin')
      .set('Authorization', `Bearer ${userToken}`);
    expect(adminRes.status).toBe(403);
    expect(adminRes.body.error.code).toBe('FORBIDDEN');
  });

  it('allows ADMIN to access admin-only routes', async () => {
    const app = buildProtectedTestApp();
    const adminToken = jwt.sign(
      { sub: adminUserId, role: UserRole.ADMIN },
      TEST_JWT_SECRET,
      { expiresIn: '1h' }
    );

    const response = await request(app)
      .get('/protected/admin')
      .set('Authorization', `Bearer ${adminToken}`);

    expect(response.status).toBe(200);
    expect(response.body.user).toEqual({
      id: adminUserId,
      name: 'Admin User',
      email: 'admin@example.com',
      role: 'ADMIN'
    });
  });

  it('rejects token for a user that no longer exists in the database', async () => {
    const app = buildProtectedTestApp();
    const ghostToken = jwt.sign(
      { sub: '11111111-1111-4111-8111-111111111111', role: UserRole.USER },
      TEST_JWT_SECRET,
      { expiresIn: '1h' }
    );

    const response = await request(app)
      .get('/protected/user')
      .set('Authorization', `Bearer ${ghostToken}`);

    expect(response.status).toBe(401);
  });
});
