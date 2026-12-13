import cors from 'cors';
import express, { type Express } from 'express';
import { errorHandler, notFoundHandler } from './middleware/error-handler';

export interface AppOptions {
  corsOrigin: string;
}

export function createApp(options: AppOptions): Express {
  const app = express();

  app.use(cors({ origin: options.corsOrigin }));
  app.use(express.json({ limit: '1mb' }));

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
