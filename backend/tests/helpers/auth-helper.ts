import { UserRole, type PrismaClient } from '@prisma/client';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';

export const TEST_JWT_SECRET = 'test-jwt-secret-that-is-at-least-32-characters-long';

export async function createTestUserWithToken(
  prisma: PrismaClient,
  options: {
    name?: string;
    email: string;
    role?: UserRole;
  }
) {
  const passwordHash = await bcrypt.hash('TestPassword123', 4);
  const user = await prisma.user.create({
    data: {
      name: options.name ?? 'Test User',
      email: options.email.toLowerCase(),
      passwordHash,
      role: options.role ?? UserRole.USER
    }
  });

  const token = jwt.sign(
    { sub: user.id, role: user.role },
    TEST_JWT_SECRET,
    { expiresIn: '1h' }
  );

  return { user, token };
}
