import { PrismaClient } from '@prisma/client';
import dotenv from 'dotenv';

dotenv.config();

export function getTestDatabaseUrl(): string {
  const testUrl = process.env.TEST_DATABASE_URL;
  if (!testUrl) {
    throw new Error('TEST_DATABASE_URL must be set to run PostgreSQL integration tests.');
  }
  if (process.env.DATABASE_URL && testUrl === process.env.DATABASE_URL) {
    throw new Error('TEST_DATABASE_URL must not match DATABASE_URL.');
  }
  return testUrl;
}

export function createTestPrismaClient(): PrismaClient {
  return new PrismaClient({
    datasources: {
      db: {
        url: getTestDatabaseUrl()
      }
    }
  });
}

export async function resetTestDatabase(prisma: PrismaClient): Promise<void> {
  await prisma.$executeRawUnsafe(
    'TRUNCATE TABLE "Booking", "Event", "User" RESTART IDENTITY CASCADE;'
  );
}
