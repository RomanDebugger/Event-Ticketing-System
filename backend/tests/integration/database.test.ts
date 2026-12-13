import { BookingStatus, Prisma, PrismaClient, UserRole } from '@prisma/client';
import bcrypt from 'bcrypt';
import dotenv from 'dotenv';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { seedAdmin } from '../../prisma/seed';

dotenv.config();

const testDatabaseUrl = process.env.TEST_DATABASE_URL;
const describeWithDb = testDatabaseUrl ? describe : describe.skip;

describeWithDb('PostgreSQL schema, constraints, and admin seed', () => {
  let prisma: PrismaClient;

  beforeAll(async () => {
    prisma = new PrismaClient({
      datasources: {
        db: { url: testDatabaseUrl }
      }
    });
    await prisma.$connect();
  });

  beforeEach(async () => {
    await prisma.$executeRawUnsafe(
      'TRUNCATE TABLE "Booking", "Event", "User" RESTART IDENTITY CASCADE;'
    );
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('connects to PostgreSQL and stores Decimal money and UTC timestamps accurately', async () => {
    const user = await prisma.user.create({
      data: {
        name: 'Alice',
        email: 'alice@example.com',
        passwordHash: 'hashed-value',
        role: UserRole.USER
      }
    });

    const event = await prisma.event.create({
      data: {
        eventCode: 'EVT-100',
        name: 'Jazz Night',
        venue: 'Blue Note',
        category: 'concert',
        startTime: new Date('2027-06-01T19:00:00.000Z'),
        ticketPrice: new Prisma.Decimal('19.99'),
        availableSeats: 50
      }
    });

    const unitPrice = event.ticketPrice;
    const totalPrice = unitPrice.mul(3);

    const booking = await prisma.booking.create({
      data: {
        userId: user.id,
        eventId: event.id,
        tickets: 3,
        unitPriceAtBooking: unitPrice,
        totalPrice,
        status: BookingStatus.CONFIRMED
      }
    });

    expect(booking.unitPriceAtBooking.toFixed(2)).toBe('19.99');
    expect(booking.totalPrice.toFixed(2)).toBe('59.97');
    expect(event.startTime.toISOString()).toBe('2027-06-01T19:00:00.000Z');
  });

  it('enforces unique email and unique eventCode at the database level', async () => {
    await prisma.user.create({
      data: {
        name: 'User One',
        email: 'dup@example.com',
        passwordHash: 'hash1'
      }
    });

    await expect(
      prisma.user.create({
        data: {
          name: 'User Two',
          email: 'dup@example.com',
          passwordHash: 'hash2'
        }
      })
    ).rejects.toThrow();

    await prisma.event.create({
      data: {
        eventCode: 'UNIQUE-01',
        name: 'Event 1',
        venue: 'Hall A',
        category: 'conference',
        startTime: new Date('2027-07-01T10:00:00.000Z'),
        ticketPrice: new Prisma.Decimal('100.00'),
        availableSeats: 10
      }
    });

    await expect(
      prisma.event.create({
        data: {
          eventCode: 'UNIQUE-01',
          name: 'Event 2',
          venue: 'Hall B',
          category: 'conference',
          startTime: new Date('2027-08-01T10:00:00.000Z'),
          ticketPrice: new Prisma.Decimal('120.00'),
          availableSeats: 20
        }
      })
    ).rejects.toThrow();
  });

  it('enforces non-negative availableSeats and positive booking tickets via CHECK constraints', async () => {
    await expect(
      prisma.event.create({
        data: {
          eventCode: 'NEG-SEATS',
          name: 'Invalid Event',
          venue: 'Hall A',
          category: 'sports',
          startTime: new Date('2027-07-01T10:00:00.000Z'),
          ticketPrice: new Prisma.Decimal('10.00'),
          availableSeats: -1
        }
      })
    ).rejects.toThrow();

    const user = await prisma.user.create({
      data: {
        name: 'Bob',
        email: 'bob@example.com',
        passwordHash: 'hash'
      }
    });

    const event = await prisma.event.create({
      data: {
        eventCode: 'VALID-01',
        name: 'Valid Event',
        venue: 'Hall A',
        category: 'theatre',
        startTime: new Date('2027-07-01T10:00:00.000Z'),
        ticketPrice: new Prisma.Decimal('25.00'),
        availableSeats: 5
      }
    });

    await expect(
      prisma.booking.create({
        data: {
          userId: user.id,
          eventId: event.id,
          tickets: 0,
          unitPriceAtBooking: new Prisma.Decimal('25.00'),
          totalPrice: new Prisma.Decimal('0.00')
        }
      })
    ).rejects.toThrow();
  });

  it('restricts event deletion when any booking history exists (including CANCELLED)', async () => {
    const user = await prisma.user.create({
      data: {
        name: 'Carol',
        email: 'carol@example.com',
        passwordHash: 'hash'
      }
    });

    const event = await prisma.event.create({
      data: {
        eventCode: 'HIST-01',
        name: 'Historical Event',
        venue: 'Arena',
        category: 'concert',
        startTime: new Date('2027-09-01T18:00:00.000Z'),
        ticketPrice: new Prisma.Decimal('75.00'),
        availableSeats: 100
      }
    });

    await prisma.booking.create({
      data: {
        userId: user.id,
        eventId: event.id,
        tickets: 2,
        unitPriceAtBooking: new Prisma.Decimal('75.00'),
        totalPrice: new Prisma.Decimal('150.00'),
        status: BookingStatus.CANCELLED,
        cancelledAt: new Date()
      }
    });

    await expect(
      prisma.event.delete({
        where: { id: event.id }
      })
    ).rejects.toThrow();
  });

  it('seedAdmin creates an ADMIN user with hashed password and is idempotent', async () => {
    const first = await seedAdmin(prisma, {
      ADMIN_NAME: 'Seed Admin',
      ADMIN_EMAIL: 'Admin@Example.com',
      ADMIN_PASSWORD: 'StrongSeedPassword123'
    });

    const second = await seedAdmin(prisma, {
      ADMIN_NAME: 'Seed Admin Updated',
      ADMIN_EMAIL: 'admin@example.com',
      ADMIN_PASSWORD: 'StrongSeedPassword123'
    });

    expect(first.id).toBe(second.id);
    expect(second.role).toBe(UserRole.ADMIN);
    expect(second.email).toBe('admin@example.com');
    expect(second.passwordHash).not.toBe('StrongSeedPassword123');
    expect(await bcrypt.compare('StrongSeedPassword123', second.passwordHash)).toBe(true);

    const adminCount = await prisma.user.count({
      where: { email: 'admin@example.com' }
    });
    expect(adminCount).toBe(1);
  });
});
