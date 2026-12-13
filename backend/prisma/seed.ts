import { PrismaClient, UserRole, type User } from '@prisma/client';
import bcrypt from 'bcrypt';
import dotenv from 'dotenv';
import { parseSeedEnv } from '../src/config/env';

export async function seedAdmin(
  prisma: PrismaClient,
  rawEnv: Record<string, string | undefined>
): Promise<User> {
  const seedConfig = parseSeedEnv(rawEnv);
  const passwordHash = await bcrypt.hash(
    seedConfig.ADMIN_PASSWORD,
    seedConfig.BCRYPT_SALT_ROUNDS
  );

  return prisma.user.upsert({
    where: { email: seedConfig.ADMIN_EMAIL },
    update: {
      name: seedConfig.ADMIN_NAME,
      passwordHash,
      role: UserRole.ADMIN
    },
    create: {
      name: seedConfig.ADMIN_NAME,
      email: seedConfig.ADMIN_EMAIL,
      passwordHash,
      role: UserRole.ADMIN
    }
  });
}

async function runSeed(): Promise<void> {
  dotenv.config();
  const prisma = new PrismaClient();
  try {
    await prisma.$connect();
    const admin = await seedAdmin(prisma, process.env);
    console.log(`Seeded admin user: ${admin.email} (${admin.id})`);
  } finally {
    await prisma.$disconnect();
  }
}

if (require.main === module) {
  runSeed().catch((error: unknown) => {
    console.error('Admin seed failed:', error);
    process.exit(1);
  });
}
