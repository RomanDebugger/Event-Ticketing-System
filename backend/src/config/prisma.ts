import { PrismaClient } from '@prisma/client';
import { getEnv } from './env';

let prismaInstance: PrismaClient | undefined;

export function getPrismaClient(): PrismaClient {
  if (!prismaInstance) {
    const env = getEnv();
    prismaInstance = new PrismaClient({
      datasources: {
        db: {
          url: env.DATABASE_URL
        }
      }
    });
  }
  return prismaInstance;
}
