import { z } from 'zod';

const MAX_PG_INT4 = 2_147_483_647;

export const eventBookingParamSchema = z.object({
  id: z.string().uuid('Event ID must be a valid UUID.')
});

export const bookingIdParamSchema = z.object({
  id: z.string().uuid('Booking ID must be a valid UUID.')
});

export const createBookingSchema = z
  .object({
    tickets: z
      .number({ invalid_type_error: 'tickets must be an integer.' })
      .int('tickets must be a whole number.')
      .min(1, 'tickets must be at least 1.')
      .max(MAX_PG_INT4)
  })
  .strict();

export type CreateBookingInput = z.infer<typeof createBookingSchema>;
