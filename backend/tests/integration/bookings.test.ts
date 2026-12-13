import { BookingStatus, Prisma, UserRole, type PrismaClient } from '@prisma/client';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app';
import { createTestUserWithToken, TEST_JWT_SECRET } from '../helpers/auth-helper';
import { createTestPrismaClient, resetTestDatabase } from '../helpers/test-db';

describe('Bookings API & Concurrency (/api/events/:id/book, /api/bookings/me, /api/bookings/:id/cancel)', () => {
  let prisma: PrismaClient;
  let aliceToken: string;
  let aliceId: string;
  let bobToken: string;
  let bobId: string;
  let adminToken: string;

  beforeAll(async () => {
    prisma = createTestPrismaClient();
    await prisma.$connect();
  });

  beforeEach(async () => {
    await resetTestDatabase(prisma);
    const alice = await createTestUserWithToken(prisma, {
      name: 'Alice',
      email: 'alice@example.com',
      role: UserRole.USER
    });
    const bob = await createTestUserWithToken(prisma, {
      name: 'Bob',
      email: 'bob@example.com',
      role: UserRole.USER
    });
    const admin = await createTestUserWithToken(prisma, {
      name: 'Admin',
      email: 'admin@example.com',
      role: UserRole.ADMIN
    });

    aliceToken = alice.token;
    aliceId = alice.user.id;
    bobToken = bob.token;
    bobId = bob.user.id;
    adminToken = admin.token;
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

  async function seedEvent(overrides: Partial<Prisma.EventCreateInput> = {}) {
    return prisma.event.create({
      data: {
        eventCode: `EVT-${Math.random().toString(36).slice(2, 8).toUpperCase()}`,
        name: 'Sample Concert',
        venue: 'Main Arena',
        category: 'concert',
        startTime: new Date('2027-10-01T19:00:00.000Z'),
        ticketPrice: new Prisma.Decimal('49.99'),
        availableSeats: 10,
        ...overrides
      }
    });
  }

  describe('POST /api/events/:id/book', () => {
    it('books tickets, deducts seats, computes Decimal total, and snapshots price against later event price changes', async () => {
      const app = buildApp();
      const event = await seedEvent({
        ticketPrice: new Prisma.Decimal('19.99'),
        availableSeats: 10
      });

      const bookRes = await request(app)
        .post(`/api/events/${event.id}/book`)
        .set('Authorization', `Bearer ${aliceToken}`)
        .send({ tickets: 3 });

      expect(bookRes.status).toBe(201);
      expect(bookRes.body.booking).toEqual({
        id: expect.any(String),
        userId: aliceId,
        eventId: event.id,
        tickets: 3,
        unitPriceAtBooking: '19.99',
        totalPrice: '59.97',
        status: 'CONFIRMED',
        createdAt: expect.any(String),
        cancelledAt: null,
        event: expect.objectContaining({
          id: event.id,
          eventCode: event.eventCode,
          availableSeats: 7
        })
      });

      const updatedEvent = await prisma.event.findUnique({ where: { id: event.id } });
      expect(updatedEvent?.availableSeats).toBe(7);

      // Admin updates ticket price; existing booking snapshot must remain unchanged
      const priceUpdate = await request(app)
        .put(`/api/events/${event.id}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ ticketPrice: '99.00' });
      expect(priceUpdate.status).toBe(200);

      const meRes = await request(app)
        .get('/api/bookings/me')
        .set('Authorization', `Bearer ${aliceToken}`);
      expect(meRes.status).toBe(200);
      expect(meRes.body.bookings[0].unitPriceAtBooking).toBe('19.99');
      expect(meRes.body.bookings[0].totalPrice).toBe('59.97');
    });

    it('rejects unauthenticated requests, invalid ticket counts, and extra client-supplied fields without changing seats', async () => {
      const app = buildApp();
      const event = await seedEvent({ availableSeats: 5 });

      const unauth = await request(app).post(`/api/events/${event.id}/book`).send({ tickets: 1 });
      expect(unauth.status).toBe(401);

      const invalidPayloads = [
        { tickets: 0 },
        { tickets: -2 },
        { tickets: 1.5 },
        { tickets: '2' },
        {},
        { tickets: 1, userId: bobId },
        { tickets: 1, totalPrice: '0.00' }
      ];

      for (const payload of invalidPayloads) {
        const res = await request(app)
          .post(`/api/events/${event.id}/book`)
          .set('Authorization', `Bearer ${aliceToken}`)
          .send(payload);
        expect(res.status).toBe(400);
      }

      const after = await prisma.event.findUnique({ where: { id: event.id } });
      expect(after?.availableSeats).toBe(5);
      expect(await prisma.booking.count()).toBe(0);
    });

    it('rejects insufficient seats (409), past/started events (409), and unknown events (404) atomically', async () => {
      const app = buildApp();
      const smallEvent = await seedEvent({ availableSeats: 2 });
      const pastEvent = await seedEvent({
        startTime: new Date(Date.now() - 1000),
        availableSeats: 50
      });

      const tooMany = await request(app)
        .post(`/api/events/${smallEvent.id}/book`)
        .set('Authorization', `Bearer ${aliceToken}`)
        .send({ tickets: 3 });
      expect(tooMany.status).toBe(409);
      expect(tooMany.body.error.code).toBe('INSUFFICIENT_SEATS');

      const pastRes = await request(app)
        .post(`/api/events/${pastEvent.id}/book`)
        .set('Authorization', `Bearer ${aliceToken}`)
        .send({ tickets: 1 });
      expect(pastRes.status).toBe(409);
      expect(pastRes.body.error.code).toBe('EVENT_ALREADY_STARTED');

      const missingRes = await request(app)
        .post('/api/events/11111111-1111-4111-8111-111111111111/book')
        .set('Authorization', `Bearer ${aliceToken}`)
        .send({ tickets: 1 });
      expect(missingRes.status).toBe(404);

      expect((await prisma.event.findUnique({ where: { id: smallEvent.id } }))?.availableSeats).toBe(2);
      expect((await prisma.event.findUnique({ where: { id: pastEvent.id } }))?.availableSeats).toBe(50);
      expect(await prisma.booking.count()).toBe(0);
    });

    it('prevents overselling when concurrent bookings compete for remaining seats', async () => {
      const app = buildApp();
      const event = await seedEvent({ availableSeats: 5 });

      const requests = Array.from({ length: 10 }, (_, idx) =>
        request(app)
          .post(`/api/events/${event.id}/book`)
          .set('Authorization', `Bearer ${idx % 2 === 0 ? aliceToken : bobToken}`)
          .send({ tickets: 2 })
      );

      const responses = await Promise.all(requests);
      const successes = responses.filter((r) => r.status === 201);
      const conflicts = responses.filter((r) => r.status === 409);

      expect(successes).toHaveLength(2);
      expect(conflicts).toHaveLength(8);

      const finalEvent = await prisma.event.findUnique({ where: { id: event.id } });
      expect(finalEvent?.availableSeats).toBe(1);

      const bookings = await prisma.booking.findMany({ where: { eventId: event.id } });
      expect(bookings).toHaveLength(2);
      expect(bookings.reduce((sum, b) => sum + b.tickets, 0)).toBe(4);
    });

    it('preserves inventory consistency under concurrent add-seats and bookings', async () => {
      const app = buildApp();
      const event = await seedEvent({ availableSeats: 4 });

      const bookRequests = Array.from({ length: 4 }, () =>
        request(app)
          .post(`/api/events/${event.id}/book`)
          .set('Authorization', `Bearer ${aliceToken}`)
          .send({ tickets: 1 })
      );

      const addSeatRequests = [
        request(app)
          .post(`/api/events/${event.id}/add-seats`)
          .set('Authorization', `Bearer ${adminToken}`)
          .send({ seats: 5 }),
        request(app)
          .post(`/api/events/${event.id}/add-seats`)
          .set('Authorization', `Bearer ${adminToken}`)
          .send({ seats: 5 })
      ];

      const results = await Promise.all([...bookRequests, ...addSeatRequests]);
      expect(results.every((r) => r.status === 200 || r.status === 201)).toBe(true);

      const finalEvent = await prisma.event.findUnique({ where: { id: event.id } });
      expect(finalEvent?.availableSeats).toBe(10); // 4 - 4 + 5 + 5
    });
  });

  describe('GET /api/bookings/me', () => {
    it('returns only the authenticated user bookings sorted newest first, including cancelled bookings', async () => {
      const app = buildApp();
      const event = await seedEvent({ availableSeats: 20 });

      const firstBook = await request(app)
        .post(`/api/events/${event.id}/book`)
        .set('Authorization', `Bearer ${aliceToken}`)
        .send({ tickets: 1 });
      const secondBook = await request(app)
        .post(`/api/events/${event.id}/book`)
        .set('Authorization', `Bearer ${aliceToken}`)
        .send({ tickets: 2 });
      await request(app)
        .post(`/api/events/${event.id}/book`)
        .set('Authorization', `Bearer ${bobToken}`)
        .send({ tickets: 3 });

      await request(app)
        .post(`/api/bookings/${firstBook.body.booking.id}/cancel`)
        .set('Authorization', `Bearer ${aliceToken}`);

      const aliceBookings = await request(app)
        .get('/api/bookings/me')
        .set('Authorization', `Bearer ${aliceToken}`);

      expect(aliceBookings.status).toBe(200);
      expect(aliceBookings.body.bookings).toHaveLength(2);
      expect(aliceBookings.body.bookings.map((b: { id: string }) => b.id)).toEqual([
        secondBook.body.booking.id,
        firstBook.body.booking.id
      ]);
      expect(aliceBookings.body.bookings[0].status).toBe('CONFIRMED');
      expect(aliceBookings.body.bookings[1].status).toBe('CANCELLED');
    });
  });

  describe('POST /api/bookings/:id/cancel', () => {
    it('allows only the booking owner (not even ADMIN) to cancel before event starts and restores seats once', async () => {
      const app = buildApp();
      const event = await seedEvent({ availableSeats: 10 });

      const bookRes = await request(app)
        .post(`/api/events/${event.id}/book`)
        .set('Authorization', `Bearer ${aliceToken}`)
        .send({ tickets: 4 });
      const bookingId = bookRes.body.booking.id as string;

      // Another user forbidden
      const bobAttempt = await request(app)
        .post(`/api/bookings/${bookingId}/cancel`)
        .set('Authorization', `Bearer ${bobToken}`);
      expect(bobAttempt.status).toBe(403);

      // Admin also forbidden from cancelling another user's booking
      const adminAttempt = await request(app)
        .post(`/api/bookings/${bookingId}/cancel`)
        .set('Authorization', `Bearer ${adminToken}`);
      expect(adminAttempt.status).toBe(403);

      // Owner cancels
      const cancelRes = await request(app)
        .post(`/api/bookings/${bookingId}/cancel`)
        .set('Authorization', `Bearer ${aliceToken}`);
      expect(cancelRes.status).toBe(200);
      expect(cancelRes.body.booking.status).toBe('CANCELLED');
      expect(cancelRes.body.booking.cancelledAt).toEqual(expect.any(String));

      const afterEvent = await prisma.event.findUnique({ where: { id: event.id } });
      expect(afterEvent?.availableSeats).toBe(10);

      // Repeated cancel rejected with 409
      const secondCancel = await request(app)
        .post(`/api/bookings/${bookingId}/cancel`)
        .set('Authorization', `Bearer ${aliceToken}`);
      expect(secondCancel.status).toBe(409);
      expect(secondCancel.body.error.code).toBe('BOOKING_ALREADY_CANCELLED');

      const afterSecondAttempt = await prisma.event.findUnique({ where: { id: event.id } });
      expect(afterSecondAttempt?.availableSeats).toBe(10);
    });

    it('rejects cancellation after the event has started without restoring seats', async () => {
      const app = buildApp();
      const event = await seedEvent({
        startTime: new Date(Date.now() - 60_000),
        availableSeats: 5
      });

      const booking = await prisma.booking.create({
        data: {
          userId: aliceId,
          eventId: event.id,
          tickets: 2,
          unitPriceAtBooking: new Prisma.Decimal('49.99'),
          totalPrice: new Prisma.Decimal('99.98'),
          status: BookingStatus.CONFIRMED
        }
      });

      const res = await request(app)
        .post(`/api/bookings/${booking.id}/cancel`)
        .set('Authorization', `Bearer ${aliceToken}`);

      expect(res.status).toBe(409);
      expect(res.body.error.code).toBe('EVENT_ALREADY_STARTED');

      const storedBooking = await prisma.booking.findUnique({ where: { id: booking.id } });
      expect(storedBooking?.status).toBe(BookingStatus.CONFIRMED);
      const storedEvent = await prisma.event.findUnique({ where: { id: event.id } });
      expect(storedEvent?.availableSeats).toBe(5);
    });

    it('allows at most one success when concurrent cancellation requests hit the same booking', async () => {
      const app = buildApp();
      const event = await seedEvent({ availableSeats: 10 });

      const bookRes = await request(app)
        .post(`/api/events/${event.id}/book`)
        .set('Authorization', `Bearer ${aliceToken}`)
        .send({ tickets: 3 });
      const bookingId = bookRes.body.booking.id as string;

      const cancelRequests = Array.from({ length: 5 }, () =>
        request(app)
          .post(`/api/bookings/${bookingId}/cancel`)
          .set('Authorization', `Bearer ${aliceToken}`)
      );

      const responses = await Promise.all(cancelRequests);
      const successes = responses.filter((r) => r.status === 200);
      const conflicts = responses.filter((r) => r.status === 409);

      expect(successes).toHaveLength(1);
      expect(conflicts).toHaveLength(4);

      const finalEvent = await prisma.event.findUnique({ where: { id: event.id } });
      expect(finalEvent?.availableSeats).toBe(10);
    });

    it('rejects unauthenticated requests, invalid UUIDs, and unknown booking IDs', async () => {
      const app = buildApp();

      const unauthMe = await request(app).get('/api/bookings/me');
      expect(unauthMe.status).toBe(401);

      const unauthCancel = await request(app).post(
        '/api/bookings/11111111-1111-4111-8111-111111111111/cancel'
      );
      expect(unauthCancel.status).toBe(401);

      const badBookId = await request(app)
        .post('/api/events/not-a-uuid/book')
        .set('Authorization', `Bearer ${aliceToken}`)
        .send({ tickets: 1 });
      expect(badBookId.status).toBe(400);

      const badCancelId = await request(app)
        .post('/api/bookings/not-a-uuid/cancel')
        .set('Authorization', `Bearer ${aliceToken}`);
      expect(badCancelId.status).toBe(400);

      const missingBooking = await request(app)
        .post('/api/bookings/11111111-1111-4111-8111-111111111111/cancel')
        .set('Authorization', `Bearer ${aliceToken}`);
      expect(missingBooking.status).toBe(404);
      expect(missingBooking.body.error.code).toBe('BOOKING_NOT_FOUND');
    });
  });
});
