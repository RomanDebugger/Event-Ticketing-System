import { Prisma } from '@prisma/client';
import { z } from 'zod';

const MAX_DECIMAL_PRICE = new Prisma.Decimal('9999999999.99');
const MAX_PG_INT4 = 2_147_483_647;
const DATE_ONLY_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const DECIMAL_PRICE_REGEX = /^\d+(\.\d{1,2})?$/;

const emptyStringToUndefined = (value: unknown): unknown => {
  if (typeof value === 'string' && value.trim() === '') {
    return undefined;
  }
  return value;
};

const decimalPriceSchema = z
  .union([z.string(), z.number()])
  .transform((value, ctx) => {
    const raw = typeof value === 'number' ? String(value) : value.trim();
    if (!DECIMAL_PRICE_REGEX.test(raw)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Price must be a non-negative number with at most 2 decimal places.'
      });
      return z.NEVER;
    }

    const decimal = new Prisma.Decimal(raw);
    if (decimal.gt(MAX_DECIMAL_PRICE)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Price exceeds maximum allowed value.'
      });
      return z.NEVER;
    }

    return decimal;
  });

const isoDateTimeWithOffsetSchema = z
  .string()
  .trim()
  .datetime({
    offset: true,
    message: 'Date/time must be a valid ISO-8601 timestamp with timezone offset or Z.'
  })
  .transform((value) => new Date(value));

export interface ParsedDateBoundary {
  operator: 'gte' | 'lte' | 'lt';
  date: Date;
  compareInstant: Date;
}

function parseStrictUtcDateOnly(value: string): { year: number; month: number; day: number } | null {
  if (!DATE_ONLY_REGEX.test(value)) {
    return null;
  }

  const parts = value.split('-');
  const year = Number(parts[0]);
  const month = Number(parts[1]);
  const day = Number(parts[2]);

  const probe = new Date(Date.UTC(year, month - 1, day));
  if (
    probe.getUTCFullYear() !== year ||
    probe.getUTCMonth() !== month - 1 ||
    probe.getUTCDate() !== day
  ) {
    return null;
  }

  return { year, month, day };
}

function createSearchDateSchema(bound: 'start' | 'end') {
  return z.preprocess(
    emptyStringToUndefined,
    z
      .string()
      .trim()
      .transform((value, ctx): ParsedDateBoundary => {
        if (DATE_ONLY_REGEX.test(value)) {
          const parsed = parseStrictUtcDateOnly(value);
          if (!parsed) {
            ctx.addIssue({
              code: z.ZodIssueCode.custom,
              message: `${bound === 'start' ? 'startDate' : 'endDate'} is not a valid calendar date.`
            });
            return z.NEVER;
          }

          if (bound === 'start') {
            const startUtc = new Date(Date.UTC(parsed.year, parsed.month - 1, parsed.day));
            return { operator: 'gte', date: startUtc, compareInstant: startUtc };
          }

          // Inclusive calendar endDate uses the next UTC day's midnight as an exclusive upper bound.
          const nextDayMidnight = new Date(
            Date.UTC(parsed.year, parsed.month - 1, parsed.day + 1)
          );
          return {
            operator: 'lt',
            date: nextDayMidnight,
            compareInstant: new Date(nextDayMidnight.getTime() - 1)
          };
        }

        const isoCheck = z.string().datetime({ offset: true }).safeParse(value);
        if (!isoCheck.success) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: `${bound === 'start' ? 'startDate' : 'endDate'} must be YYYY-MM-DD or an ISO-8601 timestamp with timezone.`
          });
          return z.NEVER;
        }

        const instant = new Date(isoCheck.data);
        return {
          operator: bound === 'start' ? 'gte' : 'lte',
          date: instant,
          compareInstant: instant
        };
      })
      .optional()
  );
}

const optionalTrimmedString = z.preprocess(
  emptyStringToUndefined,
  z.string().trim().min(1).max(200).optional()
);

const optionalQueryPrice = z.preprocess(emptyStringToUndefined, decimalPriceSchema.optional());

export const eventIdParamSchema = z.object({
  id: z.string().uuid('Event ID must be a valid UUID.')
});

export const createEventSchema = z
  .object({
    eventCode: z
      .string()
      .trim()
      .min(1, 'Event code is required.')
      .max(64)
      .transform((value) => value.toUpperCase()),
    name: z.string().trim().min(1, 'Event name is required.').max(200),
    venue: z.string().trim().min(1, 'Venue is required.').max(200),
    category: z.string().trim().min(1, 'Category is required.').max(100),
    startTime: isoDateTimeWithOffsetSchema,
    ticketPrice: decimalPriceSchema,
    availableSeats: z
      .number({ invalid_type_error: 'availableSeats must be an integer.' })
      .int('availableSeats must be a whole number.')
      .min(0, 'availableSeats cannot be negative.')
      .max(MAX_PG_INT4)
  })
  .strict();

export const updateEventSchema = z
  .object({
    eventCode: z
      .string()
      .trim()
      .min(1, 'Event code cannot be empty.')
      .max(64)
      .transform((value) => value.toUpperCase())
      .optional(),
    name: z.string().trim().min(1, 'Event name cannot be empty.').max(200).optional(),
    venue: z.string().trim().min(1, 'Venue cannot be empty.').max(200).optional(),
    category: z.string().trim().min(1, 'Category cannot be empty.').max(100).optional(),
    startTime: isoDateTimeWithOffsetSchema.optional(),
    ticketPrice: decimalPriceSchema.optional()
  })
  .strict()
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one updatable field must be provided.'
  });

export const addSeatsSchema = z
  .object({
    seats: z
      .number({ invalid_type_error: 'seats must be an integer.' })
      .int('seats must be a whole number.')
      .min(1, 'seats must be at least 1.')
      .max(MAX_PG_INT4)
  })
  .strict();

export const searchEventsQuerySchema = z
  .object({
    name: optionalTrimmedString,
    venue: optionalTrimmedString,
    category: optionalTrimmedString,
    startDate: createSearchDateSchema('start'),
    endDate: createSearchDateSchema('end'),
    minPrice: optionalQueryPrice,
    maxPrice: optionalQueryPrice
  })
  .strict()
  .superRefine((query, ctx) => {
    if (query.startDate && query.endDate) {
      if (query.startDate.compareInstant.getTime() > query.endDate.compareInstant.getTime()) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['startDate'],
          message: 'startDate cannot be after endDate.'
        });
      }
    }

    if (query.minPrice && query.maxPrice && query.minPrice.gt(query.maxPrice)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['minPrice'],
        message: 'minPrice cannot exceed maxPrice.'
      });
    }
  });

export type CreateEventInput = z.infer<typeof createEventSchema>;
export type UpdateEventInput = z.infer<typeof updateEventSchema>;
export type AddSeatsInput = z.infer<typeof addSeatsSchema>;
export type SearchEventsQuery = z.infer<typeof searchEventsQuerySchema>;
