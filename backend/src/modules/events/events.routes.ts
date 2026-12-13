import { UserRole } from '@prisma/client';
import { Router, type RequestHandler } from 'express';
import { authorize } from '../../middleware/authorize';
import { validate } from '../../middleware/validate';
import { createEventsController } from './events.controller';
import {
  addSeatsSchema,
  createEventSchema,
  eventIdParamSchema,
  searchEventsQuerySchema,
  updateEventSchema
} from './events.schema';
import type { EventsService } from './events.service';

export function createEventsRouter(
  eventsService: EventsService,
  requireAuth: RequestHandler
): Router {
  const router = Router();
  const controller = createEventsController(eventsService);
  const requireAdmin = authorize(UserRole.ADMIN);

  router.use(requireAuth);

  // Register static /search before /:id parameterized routes.
  router.get('/search', validate({ query: searchEventsQuerySchema }), controller.searchEvents);
  router.get('/', controller.listUpcomingEvents);

  router.post('/', requireAdmin, validate({ body: createEventSchema }), controller.createEvent);
  router.put(
    '/:id',
    requireAdmin,
    validate({ params: eventIdParamSchema, body: updateEventSchema }),
    controller.updateEvent
  );
  router.delete(
    '/:id',
    requireAdmin,
    validate({ params: eventIdParamSchema }),
    controller.deleteEvent
  );
  router.post(
    '/:id/add-seats',
    requireAdmin,
    validate({ params: eventIdParamSchema, body: addSeatsSchema }),
    controller.addSeats
  );

  return router;
}
