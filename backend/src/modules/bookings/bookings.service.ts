import { BookingStatus, Prisma, type Booking, type Event, type PrismaClient } from '@prisma/client';
import {
  BadRequestError,
  ConflictError,
  ForbiddenError,
  NotFoundError
} from '../../errors/app-error';
import { serializeEvent, type SerializedEvent } from '../events/events.service';

const MAX_DECIMAL_PRICE = new Prisma.Decimal('9999999999.99');

export interface SerializedBooking {
  id: string;
  userId: string;
  eventId: string;
  tickets: number;
  unitPriceAtBooking: string;
  totalPrice: string;
  status: BookingStatus;
  createdAt: string;
  cancelledAt: string | null;
  event: SerializedEvent;
}

type BookingWithEvent = Booking & { event: Event };

function serializeBooking(booking: BookingWithEvent): SerializedBooking {
  return {
    id: booking.id,
    userId: booking.userId,
    eventId: booking.eventId,
    tickets: booking.tickets,
    unitPriceAtBooking: booking.unitPriceAtBooking.toFixed(2),
    totalPrice: booking.totalPrice.toFixed(2),
    status: booking.status,
    createdAt: booking.createdAt.toISOString(),
    cancelledAt: booking.cancelledAt ? booking.cancelledAt.toISOString() : null,
    event: serializeEvent(booking.event)
  };
}

export function createBookingsService(prisma: PrismaClient) {
  return {
    async bookTickets(
      userId: string,
      eventId: string,
      tickets: number
    ): Promise<SerializedBooking> {
      return prisma.$transaction(async (tx) => {
        // Lock the target event row so concurrent bookings for the same event
        // serialize cleanly and evaluate availability/time against committed state.
        const lockedEvents = await tx.$queryRaw<
          Array<{
            id: string;
            startTime: Date;
            ticketPrice: Prisma.Decimal;
            availableSeats: number;
            dbNow: Date;
          }>
        >`
          SELECT
            "id",
            "startTime",
            "ticketPrice",
            "availableSeats",
            clock_timestamp() AS "dbNow"
          FROM "Event"
          WHERE "id" = ${eventId}::uuid
          FOR UPDATE
        `;

        const event = lockedEvents[0];
        if (!event) {
          throw new NotFoundError('EVENT_NOT_FOUND', 'Event not found.');
        }

        if (event.startTime.getTime() <= event.dbNow.getTime()) {
          throw new ConflictError(
            'EVENT_ALREADY_STARTED',
            'Cannot book tickets for an event that has already started.'
          );
        }

        if (event.availableSeats < tickets) {
          throw new ConflictError(
            'INSUFFICIENT_SEATS',
            'Not enough seats are available for this booking.'
          );
        }

        const unitPriceAtBooking = new Prisma.Decimal(event.ticketPrice);
        const totalPrice = unitPriceAtBooking.mul(tickets);
        if (totalPrice.gt(MAX_DECIMAL_PRICE)) {
          throw new BadRequestError(
            'BOOKING_TOTAL_OVERFLOW',
            'Calculated booking total exceeds maximum allowed amount.'
          );
        }

        await tx.event.update({
          where: { id: eventId },
          data: {
            availableSeats: { decrement: tickets }
          }
        });

        const booking = await tx.booking.create({
          data: {
            userId,
            eventId,
            tickets,
            unitPriceAtBooking,
            totalPrice,
            status: BookingStatus.CONFIRMED
          },
          include: {
            event: true
          }
        });

        return serializeBooking(booking);
      });
    },

    async listUserBookings(userId: string): Promise<SerializedBooking[]> {
      const bookings = await prisma.booking.findMany({
        where: { userId },
        include: { event: true },
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }]
      });

      return bookings.map(serializeBooking);
    },

    async cancelBooking(userId: string, bookingId: string): Promise<SerializedBooking> {
      return prisma.$transaction(async (tx) => {
        // Lock Booking before Event (Booking -> Event order) to serialize duplicate
        // cancellation attempts and remain deadlock-free with Event-only locks.
        const lockedBookings = await tx.$queryRaw<
          Array<{
            id: string;
            userId: string;
            eventId: string;
            tickets: number;
            status: BookingStatus;
          }>
        >`
          SELECT "id", "userId", "eventId", "tickets", "status"
          FROM "Booking"
          WHERE "id" = ${bookingId}::uuid
          FOR UPDATE
        `;

        const booking = lockedBookings[0];
        if (!booking) {
          throw new NotFoundError('BOOKING_NOT_FOUND', 'Booking not found.');
        }

        if (booking.userId !== userId) {
          throw new ForbiddenError('You can only cancel your own bookings.');
        }

        if (booking.status === BookingStatus.CANCELLED) {
          throw new ConflictError(
            'BOOKING_ALREADY_CANCELLED',
            'This booking has already been cancelled.'
          );
        }

        const lockedEvents = await tx.$queryRaw<
          Array<{
            id: string;
            startTime: Date;
            dbNow: Date;
          }>
        >`
          SELECT "id", "startTime", clock_timestamp() AS "dbNow"
          FROM "Event"
          WHERE "id" = ${booking.eventId}::uuid
          FOR UPDATE
        `;

        const event = lockedEvents[0];
        if (!event) {
          throw new NotFoundError('EVENT_NOT_FOUND', 'Associated event not found.');
        }

        if (event.startTime.getTime() <= event.dbNow.getTime()) {
          throw new ConflictError(
            'EVENT_ALREADY_STARTED',
            'Cannot cancel a booking after the event has started.'
          );
        }

        const cancelledAt = event.dbNow;
        const updatedBooking = await tx.booking.update({
          where: { id: bookingId },
          data: {
            status: BookingStatus.CANCELLED,
            cancelledAt
          },
          include: {
            event: true
          }
        });

        await tx.event.update({
          where: { id: booking.eventId },
          data: {
            availableSeats: { increment: booking.tickets }
          }
        });

        return serializeBooking(updatedBooking);
      });
    }
  };
}

export type BookingsService = ReturnType<typeof createBookingsService>;
