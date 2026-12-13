import { Prisma, type Event, type PrismaClient } from '@prisma/client';
import { BadRequestError, ConflictError, NotFoundError } from '../../errors/app-error';
import type {
  CreateEventInput,
  ParsedDateBoundary,
  SearchEventsQuery,
  UpdateEventInput
} from './events.schema';

const MAX_PG_INT4 = 2_147_483_647;

export interface SerializedEvent {
  id: string;
  eventCode: string;
  name: string;
  venue: string;
  category: string;
  startTime: string;
  ticketPrice: string;
  availableSeats: number;
  createdAt: string;
  updatedAt: string;
}

export function serializeEvent(event: Event): SerializedEvent {
  return {
    id: event.id,
    eventCode: event.eventCode,
    name: event.name,
    venue: event.venue,
    category: event.category,
    startTime: event.startTime.toISOString(),
    ticketPrice: event.ticketPrice.toFixed(2),
    availableSeats: event.availableSeats,
    createdAt: event.createdAt.toISOString(),
    updatedAt: event.updatedAt.toISOString()
  };
}

async function getDatabaseNow(prisma: PrismaClient): Promise<Date> {
  const rows = await prisma.$queryRaw<Array<{ now: Date }>>`SELECT clock_timestamp() AS now`;
  return rows[0]?.now ?? new Date();
}

function buildDateRangeConditions(
  dbNow: Date,
  startDate?: ParsedDateBoundary,
  endDate?: ParsedDateBoundary
): Prisma.EventWhereInput[] {
  const conditions: Prisma.EventWhereInput[] = [{ startTime: { gt: dbNow } }];

  if (startDate) {
    conditions.push({ startTime: { gte: startDate.date } });
  }
  if (endDate) {
    conditions.push(
      endDate.operator === 'lt'
        ? { startTime: { lt: endDate.date } }
        : { startTime: { lte: endDate.date } }
    );
  }

  return conditions;
}

export function createEventsService(prisma: PrismaClient) {
  return {
    async createEvent(input: CreateEventInput): Promise<SerializedEvent> {
      try {
        const created = await prisma.event.create({
          data: {
            eventCode: input.eventCode,
            name: input.name,
            venue: input.venue,
            category: input.category,
            startTime: input.startTime,
            ticketPrice: input.ticketPrice,
            availableSeats: input.availableSeats
          }
        });

        return serializeEvent(created);
      } catch (error) {
        if (
          error instanceof Prisma.PrismaClientKnownRequestError &&
          error.code === 'P2002'
        ) {
          throw new ConflictError(
            'DUPLICATE_EVENT_CODE',
            `An event with code "${input.eventCode}" already exists.`
          );
        }
        throw error;
      }
    },

    async listUpcomingEvents(): Promise<SerializedEvent[]> {
      const dbNow = await getDatabaseNow(prisma);
      const events = await prisma.event.findMany({
        where: {
          startTime: { gt: dbNow }
        },
        orderBy: { startTime: 'asc' }
      });

      return events.map(serializeEvent);
    },

    async searchUpcomingEvents(query: SearchEventsQuery): Promise<SerializedEvent[]> {
      const dbNow = await getDatabaseNow(prisma);
      const conditions: Prisma.EventWhereInput[] = buildDateRangeConditions(
        dbNow,
        query.startDate,
        query.endDate
      );

      if (query.name) {
        conditions.push({
          name: { contains: query.name, mode: 'insensitive' }
        });
      }
      if (query.venue) {
        conditions.push({
          venue: { contains: query.venue, mode: 'insensitive' }
        });
      }
      if (query.category) {
        conditions.push({
          category: { contains: query.category, mode: 'insensitive' }
        });
      }
      if (query.minPrice) {
        conditions.push({
          ticketPrice: { gte: query.minPrice }
        });
      }
      if (query.maxPrice) {
        conditions.push({
          ticketPrice: { lte: query.maxPrice }
        });
      }

      const events = await prisma.event.findMany({
        where: { AND: conditions },
        orderBy: { startTime: 'asc' }
      });

      return events.map(serializeEvent);
    },

    async updateEvent(id: string, input: UpdateEventInput): Promise<SerializedEvent> {
      try {
        const updated = await prisma.event.update({
          where: { id },
          data: {
            ...(input.eventCode !== undefined ? { eventCode: input.eventCode } : {}),
            ...(input.name !== undefined ? { name: input.name } : {}),
            ...(input.venue !== undefined ? { venue: input.venue } : {}),
            ...(input.category !== undefined ? { category: input.category } : {}),
            ...(input.startTime !== undefined ? { startTime: input.startTime } : {}),
            ...(input.ticketPrice !== undefined ? { ticketPrice: input.ticketPrice } : {})
          }
        });

        return serializeEvent(updated);
      } catch (error) {
        if (error instanceof Prisma.PrismaClientKnownRequestError) {
          if (error.code === 'P2025') {
            throw new NotFoundError('EVENT_NOT_FOUND', 'Event not found.');
          }
          if (error.code === 'P2002') {
            throw new ConflictError(
              'DUPLICATE_EVENT_CODE',
              `An event with code "${input.eventCode}" already exists.`
            );
          }
        }
        throw error;
      }
    },

    async deleteEvent(id: string): Promise<void> {
      try {
        await prisma.event.delete({
          where: { id }
        });
      } catch (error) {
        if (error instanceof Prisma.PrismaClientKnownRequestError) {
          if (error.code === 'P2025') {
            throw new NotFoundError('EVENT_NOT_FOUND', 'Event not found.');
          }
          if (error.code === 'P2003') {
            throw new ConflictError(
              'EVENT_HAS_BOOKINGS',
              'Cannot delete an event with existing booking history.'
            );
          }
        }
        throw error;
      }
    },

    async addSeats(id: string, seats: number): Promise<SerializedEvent> {
      return prisma.$transaction(async (tx) => {
        const rows = await tx.$queryRaw<Array<{ id: string; availableSeats: number }>>`
          SELECT "id", "availableSeats"
          FROM "Event"
          WHERE "id" = ${id}::uuid
          FOR UPDATE
        `;

        const existing = rows[0];
        if (!existing) {
          throw new NotFoundError('EVENT_NOT_FOUND', 'Event not found.');
        }

        if (existing.availableSeats + seats > MAX_PG_INT4) {
          throw new BadRequestError(
            'SEAT_CAPACITY_OVERFLOW',
            'Seat addition exceeds maximum allowed integer capacity.'
          );
        }

        const updated = await tx.event.update({
          where: { id },
          data: {
            availableSeats: { increment: seats }
          }
        });

        return serializeEvent(updated);
      });
    }
  };
}

export type EventsService = ReturnType<typeof createEventsService>;
