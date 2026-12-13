import { Router, type RequestHandler } from 'express';
import { validate } from '../../middleware/validate';
import { createBookingsController } from './bookings.controller';
import {
  bookingIdParamSchema,
  createBookingSchema,
  eventBookingParamSchema
} from './bookings.schema';
import type { BookingsService } from './bookings.service';

export function createBookingsRouter(
  bookingsService: BookingsService,
  requireAuth: RequestHandler
): Router {
  const router = Router();
  const controller = createBookingsController(bookingsService);

  router.use(requireAuth);

  router.post(
    '/events/:id/book',
    validate({ params: eventBookingParamSchema, body: createBookingSchema }),
    controller.bookTickets
  );
  router.get('/bookings/me', controller.listMyBookings);
  router.post(
    '/bookings/:id/cancel',
    validate({ params: bookingIdParamSchema }),
    controller.cancelBooking
  );

  return router;
}
