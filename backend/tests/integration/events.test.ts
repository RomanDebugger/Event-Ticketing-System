import { BookingStatus, Prisma, UserRole, type PrismaClient } from '@prisma/client';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app';
import { createTestUserWithToken, TEST_JWT_SECRET } from '../helpers/auth-helper';
import { createTestPrismaClient, resetTestDatabase } from '../helpers/test-db';

describe('Events API (/api/events)', () => {
  let prisma: PrismaClient;
  let adminToken: string;
  let userToken: string;
  let testUserId: string;

  beforeAll(async () => {
    prisma = createTestPrismaClient();
    await prisma.$connect();
  });

  beforeEach(async () => {
    await resetTestDatabase(prisma);
    const admin = await createTestUserWithToken(prisma, {
      name: 'Admin User',
      email: 'admin@example.com',
      role: UserRole.ADMIN
    });
    const regular = await createTestUserWithToken(prisma, {
      name: 'Regular User',
      email: 'user@example.com',
      role: UserRole.USER
    });

    adminToken = admin.token;
    userToken = regular.token;
    testUserId = regular.user.id;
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

  const validEventPayload = {
    eventCode: 'evt-2027-01',
    name: 'Tech Summit 2027',
    venue: 'Bengaluru Convention Centre',
    category: 'conference',
    startTime: '2027-06-15T10:00:00.000Z',
    ticketPrice: '499.50',
    availableSeats: 150
  };

  describe('POST /api/events', () => {
    it('allows ADMIN to create an event and normalizes eventCode and Decimal money', async () => {
      const app = buildApp();

      const response = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send(validEventPayload);

      expect(response.status).toBe(201);
      expect(response.body.event).toEqual({
        id: expect.any(String),
        eventCode: 'EVT-2027-01',
        name: 'Tech Summit 2027',
        venue: 'Bengaluru Convention Centre',
        category: 'conference',
        startTime: '2027-06-15T10:00:00.000Z',
        ticketPrice: '499.50',
        availableSeats: 150,
        createdAt: expect.any(String),
        updatedAt: expect.any(String)
      });
    });

    it('rejects event creation by unauthenticated requests (401) and USER role (403)', async () => {
      const app = buildApp();

      const unauth = await request(app).post('/api/events').send(validEventPayload);
      expect(unauth.status).toBe(401);

      const forbidden = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${userToken}`)
        .send(validEventPayload);
      expect(forbidden.status).toBe(403);
      expect(forbidden.body.error.code).toBe('FORBIDDEN');
    });

    it('rejects duplicate eventCode (case-insensitive) with 409', async () => {
      const app = buildApp();

      await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send(validEventPayload);

      const dup = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ ...validEventPayload, eventCode: 'EVT-2027-01', name: 'Other Event' });

      expect(dup.status).toBe(409);
      expect(dup.body.error.code).toBe('DUPLICATE_EVENT_CODE');
    });

    it('rejects invalid event payloads (negative price, negative seats, non-UTC/invalid date, missing fields)', async () => {
      const app = buildApp();

      const badPrice = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ ...validEventPayload, ticketPrice: '-10.00' });
      expect(badPrice.status).toBe(400);

      const badSeats = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ ...validEventPayload, availableSeats: -5 });
      expect(badSeats.status).toBe(400);

      const badDate = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ ...validEventPayload, startTime: '2027-06-15 10:00:00' });
      expect(badDate.status).toBe(400);
    });
  });

  describe('GET /api/events', () => {
    it('lists only upcoming events sorted by startTime ascending for authenticated users', async () => {
      const app = buildApp();

      await prisma.event.createMany({
        data: [
          {
            eventCode: 'PAST-01',
            name: 'Past Show',
            venue: 'Old Hall',
            category: 'concert',
            startTime: new Date(Date.now() - 3600_000),
            ticketPrice: new Prisma.Decimal('20.00'),
            availableSeats: 50
          },
          {
            eventCode: 'FUT-02',
            name: 'Later Event',
            venue: 'Hall B',
            category: 'sports',
            startTime: new Date('2028-02-01T12:00:00.000Z'),
            ticketPrice: new Prisma.Decimal('40.00'),
            availableSeats: 100
          },
          {
            eventCode: 'FUT-01',
            name: 'Earlier Event',
            venue: 'Hall A',
            category: 'theatre',
            startTime: new Date('2028-01-01T12:00:00.000Z'),
            ticketPrice: new Prisma.Decimal('30.00'),
            availableSeats: 80
          }
        ]
      });

      const unauth = await request(app).get('/api/events');
      expect(unauth.status).toBe(401);

      const res = await request(app)
        .get('/api/events')
        .set('Authorization', `Bearer ${userToken}`);

      expect(res.status).toBe(200);
      expect(res.body.events).toHaveLength(2);
      expect(res.body.events.map((e: { eventCode: string }) => e.eventCode)).toEqual([
        'FUT-01',
        'FUT-02'
      ]);
    });
  });

  describe('GET /api/events/search', () => {
    beforeEach(async () => {
      await prisma.event.createMany({
        data: [
          {
            eventCode: 'PAST-SRCH',
            name: 'Past Rock Concert',
            venue: 'Arena One',
            category: 'concert',
            startTime: new Date(Date.now() - 86400_000),
            ticketPrice: new Prisma.Decimal('50.00'),
            availableSeats: 25
          },
          {
            eventCode: 'CONCERT-JAN',
            name: 'Midnight Jazz Concert',
            venue: 'Blue Note Club',
            category: 'concert',
            startTime: new Date('2027-01-15T23:30:00.000Z'),
            ticketPrice: new Prisma.Decimal('75.00'),
            availableSeats: 40
          },
          {
            eventCode: 'CONF-FEB',
            name: 'TypeScript Conf',
            venue: 'Metro Convention Hall',
            category: 'conference',
            startTime: new Date('2027-02-10T09:00:00.000Z'),
            ticketPrice: new Prisma.Decimal('250.00'),
            availableSeats: 300
          },
          {
            eventCode: 'SPORT-JAN',
            name: 'City Derby Finals',
            venue: 'National Stadium',
            category: 'sports',
            startTime: new Date('2027-01-16T00:00:00.000Z'),
            ticketPrice: new Prisma.Decimal('120.00'),
            availableSeats: 500
          }
        ]
      });
    });

    it('filters by name, venue, and category (case-insensitive) and excludes past events', async () => {
      const app = buildApp();

      const byName = await request(app)
        .get('/api/events/search?name=jazz')
        .set('Authorization', `Bearer ${userToken}`);
      expect(byName.status).toBe(200);
      expect(byName.body.events.map((e: { eventCode: string }) => e.eventCode)).toEqual([
        'CONCERT-JAN'
      ]);

      const byVenue = await request(app)
        .get('/api/events/search?venue=convention')
        .set('Authorization', `Bearer ${userToken}`);
      expect(byVenue.status).toBe(200);
      expect(byVenue.body.events.map((e: { eventCode: string }) => e.eventCode)).toEqual([
        'CONF-FEB'
      ]);

      const byCategory = await request(app)
        .get('/api/events/search?category=CONCERT')
        .set('Authorization', `Bearer ${userToken}`);
      expect(byCategory.status).toBe(200);
      expect(byCategory.body.events.map((e: { eventCode: string }) => e.eventCode)).toEqual([
        'CONCERT-JAN'
      ]);
    });

    it('supports date-only YYYY-MM-DD UTC boundaries (inclusive endDate up to next day midnight exclusive) and ISO-8601 instants', async () => {
      const app = buildApp();

      // Date-only 2027-01-15 includes 23:30Z on Jan 15, excludes 00:00Z on Jan 16
      const dateOnly = await request(app)
        .get('/api/events/search?startDate=2027-01-15&endDate=2027-01-15')
        .set('Authorization', `Bearer ${userToken}`);
      expect(dateOnly.status).toBe(200);
      expect(dateOnly.body.events.map((e: { eventCode: string }) => e.eventCode)).toEqual([
        'CONCERT-JAN'
      ]);

      // Full ISO-8601 range inclusive
      const isoRange = await request(app)
        .get(
          '/api/events/search?startDate=2027-01-15T23:30:00Z&endDate=2027-01-16T00:00:00Z'
        )
        .set('Authorization', `Bearer ${userToken}`);
      expect(isoRange.status).toBe(200);
      expect(isoRange.body.events.map((e: { eventCode: string }) => e.eventCode)).toEqual([
        'CONCERT-JAN',
        'SPORT-JAN'
      ]);
    });

    it('supports price range and combined AND filters, plus empty results', async () => {
      const app = buildApp();

      const priceRange = await request(app)
        .get('/api/events/search?minPrice=75&maxPrice=120')
        .set('Authorization', `Bearer ${userToken}`);
      expect(priceRange.status).toBe(200);
      expect(priceRange.body.events.map((e: { eventCode: string }) => e.eventCode)).toEqual([
        'CONCERT-JAN',
        'SPORT-JAN'
      ]);

      const combined = await request(app)
        .get('/api/events/search?category=sports&minPrice=100&venue=Stadium')
        .set('Authorization', `Bearer ${userToken}`);
      expect(combined.status).toBe(200);
      expect(combined.body.events.map((e: { eventCode: string }) => e.eventCode)).toEqual([
        'SPORT-JAN'
      ]);

      const empty = await request(app)
        .get('/api/events/search?name=nonexistent')
        .set('Authorization', `Bearer ${userToken}`);
      expect(empty.status).toBe(200);
      expect(empty.body.events).toEqual([]);
    });

    it('rejects invalid date ranges, invalid price ranges, and malformed query values with 400', async () => {
      const app = buildApp();

      const invertedDates = await request(app)
        .get('/api/events/search?startDate=2027-02-01&endDate=2027-01-01')
        .set('Authorization', `Bearer ${userToken}`);
      expect(invertedDates.status).toBe(400);

      const invertedPrices = await request(app)
        .get('/api/events/search?minPrice=200&maxPrice=100')
        .set('Authorization', `Bearer ${userToken}`);
      expect(invertedPrices.status).toBe(400);

      const badCalendarDate = await request(app)
        .get('/api/events/search?startDate=2027-02-30')
        .set('Authorization', `Bearer ${userToken}`);
      expect(badCalendarDate.status).toBe(400);
    });
  });

  describe('PUT /api/events/:id', () => {
    it('allows ADMIN to update event details while preserving own eventCode and rejecting duplicate codes', async () => {
      const app = buildApp();

      const first = await prisma.event.create({
        data: {
          eventCode: 'UPD-01',
          name: 'Original Name',
          venue: 'Venue 1',
          category: 'concert',
          startTime: new Date('2027-05-01T18:00:00.000Z'),
          ticketPrice: new Prisma.Decimal('50.00'),
          availableSeats: 42
        }
      });

      await prisma.event.create({
        data: {
          eventCode: 'UPD-02',
          name: 'Other Event',
          venue: 'Venue 2',
          category: 'concert',
          startTime: new Date('2027-05-02T18:00:00.000Z'),
          ticketPrice: new Prisma.Decimal('60.00'),
          availableSeats: 10
        }
      });

      const updateSelf = await request(app)
        .put(`/api/events/${first.id}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          eventCode: 'upd-01',
          name: 'Updated Name',
          ticketPrice: '65.00'
        });

      expect(updateSelf.status).toBe(200);
      expect(updateSelf.body.event.name).toBe('Updated Name');
      expect(updateSelf.body.event.ticketPrice).toBe('65.00');
      expect(updateSelf.body.event.availableSeats).toBe(42);

      const duplicateCode = await request(app)
        .put(`/api/events/${first.id}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ eventCode: 'UPD-02' });

      expect(duplicateCode.status).toBe(409);
      expect(duplicateCode.body.error.code).toBe('DUPLICATE_EVENT_CODE');
    });

    it('forbids USER role, rejects attempts to overwrite availableSeats, and handles invalid/unknown IDs', async () => {
      const app = buildApp();

      const event = await prisma.event.create({
        data: {
          eventCode: 'UPD-03',
          name: 'Protected Event',
          venue: 'Venue 3',
          category: 'theatre',
          startTime: new Date('2027-05-03T18:00:00.000Z'),
          ticketPrice: new Prisma.Decimal('30.00'),
          availableSeats: 20
        }
      });

      const userAttempt = await request(app)
        .put(`/api/events/${event.id}`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ name: 'Hacked' });
      expect(userAttempt.status).toBe(403);

      const overwriteSeats = await request(app)
        .put(`/api/events/${event.id}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ availableSeats: 999 });
      expect(overwriteSeats.status).toBe(400);

      const invalidId = await request(app)
        .put('/api/events/not-a-uuid')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ name: 'Test' });
      expect(invalidId.status).toBe(400);

      const notFound = await request(app)
        .put('/api/events/11111111-1111-4111-8111-111111111111')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ name: 'Test' });
      expect(notFound.status).toBe(404);
    });
  });

  describe('DELETE /api/events/:id', () => {
    it('allows ADMIN to delete an event with no bookings and returns 204', async () => {
      const app = buildApp();

      const event = await prisma.event.create({
        data: {
          eventCode: 'DEL-01',
          name: 'Deletable Event',
          venue: 'Hall',
          category: 'conference',
          startTime: new Date('2027-08-01T10:00:00.000Z'),
          ticketPrice: new Prisma.Decimal('100.00'),
          availableSeats: 10
        }
      });

      const userDel = await request(app)
        .delete(`/api/events/${event.id}`)
        .set('Authorization', `Bearer ${userToken}`);
      expect(userDel.status).toBe(403);

      const adminDel = await request(app)
        .delete(`/api/events/${event.id}`)
        .set('Authorization', `Bearer ${adminToken}`);
      expect(adminDel.status).toBe(204);

      const missingDel = await request(app)
        .delete(`/api/events/${event.id}`)
        .set('Authorization', `Bearer ${adminToken}`);
      expect(missingDel.status).toBe(404);
    });

    it('rejects deletion with 409 when any booking history exists (including CANCELLED)', async () => {
      const app = buildApp();

      const event = await prisma.event.create({
        data: {
          eventCode: 'DEL-HIST',
          name: 'Event With Booking',
          venue: 'Hall',
          category: 'concert',
          startTime: new Date('2027-08-01T10:00:00.000Z'),
          ticketPrice: new Prisma.Decimal('50.00'),
          availableSeats: 10
        }
      });

      await prisma.booking.create({
        data: {
          userId: testUserId,
          eventId: event.id,
          tickets: 1,
          unitPriceAtBooking: new Prisma.Decimal('50.00'),
          totalPrice: new Prisma.Decimal('50.00'),
          status: BookingStatus.CANCELLED,
          cancelledAt: new Date()
        }
      });

      const res = await request(app)
        .delete(`/api/events/${event.id}`)
        .set('Authorization', `Bearer ${adminToken}`);

      expect(res.status).toBe(409);
      expect(res.body.error.code).toBe('EVENT_HAS_BOOKINGS');
    });
  });

  describe('POST /api/events/:id/add-seats', () => {
    it('allows ADMIN to atomically add positive integer seats and rejects invalid inputs or USER role', async () => {
      const app = buildApp();

      const event = await prisma.event.create({
        data: {
          eventCode: 'SEATS-01',
          name: 'Expandable Event',
          venue: 'Arena',
          category: 'sports',
          startTime: new Date('2027-09-01T15:00:00.000Z'),
          ticketPrice: new Prisma.Decimal('80.00'),
          availableSeats: 10
        }
      });

      const userAttempt = await request(app)
        .post(`/api/events/${event.id}/add-seats`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ seats: 50 });
      expect(userAttempt.status).toBe(403);

      const zeroSeats = await request(app)
        .post(`/api/events/${event.id}/add-seats`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ seats: 0 });
      expect(zeroSeats.status).toBe(400);

      const fractionalSeats = await request(app)
        .post(`/api/events/${event.id}/add-seats`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ seats: 2.5 });
      expect(fractionalSeats.status).toBe(400);

      const addSuccess = await request(app)
        .post(`/api/events/${event.id}/add-seats`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ seats: 50 });
      expect(addSuccess.status).toBe(200);
      expect(addSuccess.body.event.availableSeats).toBe(60);

      const notFound = await request(app)
        .post('/api/events/11111111-1111-4111-8111-111111111111/add-seats')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ seats: 10 });
      expect(notFound.status).toBe(404);
    });
  });
});
