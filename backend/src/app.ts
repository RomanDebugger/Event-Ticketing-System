import type { PrismaClient } from '@prisma/client';
import cors from 'cors';
import express, { type Express } from 'express';
import { authenticate } from './middleware/authenticate';
import { errorHandler, notFoundHandler } from './middleware/error-handler';
import { createAuthRouter } from './modules/auth/auth.routes';
import { createAuthService } from './modules/auth/auth.service';
import { createBookingsRouter } from './modules/bookings/bookings.routes';
import { createBookingsService } from './modules/bookings/bookings.service';
import { createEventsRouter } from './modules/events/events.routes';
import { createEventsService } from './modules/events/events.service';

export interface AppOptions {
  corsOrigin: string;
  prisma?: PrismaClient;
  jwtSecret?: string;
  jwtExpiresIn?: string;
  bcryptSaltRounds?: number;
}

export function createApp(options: AppOptions): Express {
  const app = express();

  app.use(cors({ origin: options.corsOrigin }));
  app.use(express.json({ limit: '1mb' }));

  if (options.prisma && options.jwtSecret) {
    const requireAuth = authenticate(options.prisma, options.jwtSecret);

    const authService = createAuthService({
      prisma: options.prisma,
      jwtSecret: options.jwtSecret,
      jwtExpiresIn: options.jwtExpiresIn ?? '1d',
      bcryptSaltRounds: options.bcryptSaltRounds ?? 10
    });

    const eventsService = createEventsService(options.prisma);
    const bookingsService = createBookingsService(options.prisma);

    app.use('/api/auth', createAuthRouter(authService));
    app.use('/api/events', createEventsRouter(eventsService, requireAuth));
    app.use('/api', createBookingsRouter(bookingsService, requireAuth));
  }

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
