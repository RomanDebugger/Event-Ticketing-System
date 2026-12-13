import type { NextFunction, Request, Response } from 'express';
import type {
  AddSeatsInput,
  CreateEventInput,
  SearchEventsQuery,
  UpdateEventInput
} from './events.schema';
import type { EventsService } from './events.service';

export function createEventsController(eventsService: EventsService) {
  return {
    async createEvent(req: Request, res: Response, next: NextFunction): Promise<void> {
      try {
        const event = await eventsService.createEvent(req.body as CreateEventInput);
        res.status(201).json({ event });
      } catch (error) {
        next(error);
      }
    },

    async listUpcomingEvents(_req: Request, res: Response, next: NextFunction): Promise<void> {
      try {
        const events = await eventsService.listUpcomingEvents();
        res.status(200).json({ events });
      } catch (error) {
        next(error);
      }
    },

    async searchEvents(req: Request, res: Response, next: NextFunction): Promise<void> {
      try {
        const events = await eventsService.searchUpcomingEvents(
          req.query as unknown as SearchEventsQuery
        );
        res.status(200).json({ events });
      } catch (error) {
        next(error);
      }
    },

    async updateEvent(req: Request, res: Response, next: NextFunction): Promise<void> {
      try {
        const id = req.params.id as string;
        const event = await eventsService.updateEvent(id, req.body as UpdateEventInput);
        res.status(200).json({ event });
      } catch (error) {
        next(error);
      }
    },

    async deleteEvent(req: Request, res: Response, next: NextFunction): Promise<void> {
      try {
        const id = req.params.id as string;
        await eventsService.deleteEvent(id);
        res.status(204).send();
      } catch (error) {
        next(error);
      }
    },

    async addSeats(req: Request, res: Response, next: NextFunction): Promise<void> {
      try {
        const id = req.params.id as string;
        const { seats } = req.body as AddSeatsInput;
        const event = await eventsService.addSeats(id, seats);
        res.status(200).json({ event });
      } catch (error) {
        next(error);
      }
    }
  };
}
