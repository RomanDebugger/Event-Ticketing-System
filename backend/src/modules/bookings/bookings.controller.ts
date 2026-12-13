import type { NextFunction, Request, Response } from 'express';
import { UnauthorizedError } from '../../errors/app-error';
import type { CreateBookingInput } from './bookings.schema';
import type { BookingsService } from './bookings.service';

export function createBookingsController(bookingsService: BookingsService) {
  return {
    async bookTickets(req: Request, res: Response, next: NextFunction): Promise<void> {
      try {
        if (!req.user) {
          throw new UnauthorizedError();
        }
        const eventId = req.params.id as string;
        const { tickets } = req.body as CreateBookingInput;
        const booking = await bookingsService.bookTickets(req.user.id, eventId, tickets);
        res.status(201).json({ booking });
      } catch (error) {
        next(error);
      }
    },

    async listMyBookings(req: Request, res: Response, next: NextFunction): Promise<void> {
      try {
        if (!req.user) {
          throw new UnauthorizedError();
        }
        const bookings = await bookingsService.listUserBookings(req.user.id);
        res.status(200).json({ bookings });
      } catch (error) {
        next(error);
      }
    },

    async cancelBooking(req: Request, res: Response, next: NextFunction): Promise<void> {
      try {
        if (!req.user) {
          throw new UnauthorizedError();
        }
        const bookingId = req.params.id as string;
        const booking = await bookingsService.cancelBooking(req.user.id, bookingId);
        res.status(200).json({ booking });
      } catch (error) {
        next(error);
      }
    }
  };
}
