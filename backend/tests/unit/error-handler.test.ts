import express from 'express';
import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { createApp } from '../../src/app';
import {
  BadRequestError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
  UnauthorizedError
} from '../../src/errors/app-error';
import { errorHandler, notFoundHandler } from '../../src/middleware/error-handler';
import { validate } from '../../src/middleware/validate';

describe('Central error handling, validation, and app setup', () => {
  function createTestApp() {
    const app = express();
    app.use(express.json());

    app.post(
      '/test/validate/:id',
      validate({
        params: z.object({ id: z.string().uuid() }),
        body: z.object({ count: z.number().int().min(1) })
      }),
      (req, res) => {
        res.status(200).json({ id: req.params.id, count: req.body.count });
      }
    );

    app.get('/test/bad-request', (_req, _res, next) => {
      next(new BadRequestError('INVALID_RANGE', 'Start date cannot be after end date.'));
    });

    app.get('/test/unauthorized', (_req, _res, next) => {
      next(new UnauthorizedError());
    });

    app.get('/test/forbidden', (_req, _res, next) => {
      next(new ForbiddenError());
    });

    app.get('/test/not-found', (_req, _res, next) => {
      next(new NotFoundError('EVENT_NOT_FOUND', 'Event not found.'));
    });

    app.get('/test/conflict', (_req, _res, next) => {
      next(new ConflictError('INSUFFICIENT_SEATS', 'Not enough seats are available.'));
    });

    app.get('/test/unexpected', (_req, _res, next) => {
      next(new Error('Sensitive database connection string leaked here'));
    });

    app.use(notFoundHandler);
    app.use(errorHandler);
    return app;
  }

  it('formats operational AppErrors consistently', async () => {
    const app = createTestApp();

    const cases = [
      { path: '/test/bad-request', status: 400, code: 'INVALID_RANGE' },
      { path: '/test/unauthorized', status: 401, code: 'UNAUTHORIZED' },
      { path: '/test/forbidden', status: 403, code: 'FORBIDDEN' },
      { path: '/test/not-found', status: 404, code: 'EVENT_NOT_FOUND' },
      { path: '/test/conflict', status: 409, code: 'INSUFFICIENT_SEATS' }
    ];

    for (const testCase of cases) {
      const response = await request(app).get(testCase.path);
      expect(response.status).toBe(testCase.status);
      expect(response.body).toEqual({
        error: {
          code: testCase.code,
          message: expect.any(String)
        }
      });
    }
  });

  it('returns 400 VALIDATION_ERROR when Zod validation fails', async () => {
    const app = createTestApp();

    const response = await request(app)
      .post('/test/validate/not-a-uuid')
      .send({ count: 0 });

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('VALIDATION_ERROR');
    expect(response.body.error.message).toBeTruthy();
  });

  it('passes valid validated payloads through to route handler', async () => {
    const app = createTestApp();
    const validId = '11111111-1111-4111-8111-111111111111';

    const response = await request(app)
      .post(`/test/validate/${validId}`)
      .send({ count: 3 });

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ id: validId, count: 3 });
  });

  it('returns 400 INVALID_JSON on malformed JSON payload', async () => {
    const app = createTestApp();

    const response = await request(app)
      .post('/test/validate/11111111-1111-4111-8111-111111111111')
      .set('Content-Type', 'application/json')
      .send('{"count":');

    expect(response.status).toBe(400);
    expect(response.body).toEqual({
      error: {
        code: 'INVALID_JSON',
        message: 'Malformed JSON request body.'
      }
    });
  });

  it('hides internal details and stack traces on unexpected 500 errors', async () => {
    const app = createTestApp();
    const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

    const response = await request(app).get('/test/unexpected');

    expect(response.status).toBe(500);
    expect(response.body).toEqual({
      error: {
        code: 'INTERNAL_SERVER_ERROR',
        message: 'An unexpected error occurred.'
      }
    });
    expect(JSON.stringify(response.body)).not.toContain('Sensitive database');
    consoleSpy.mockRestore();
  });

  it('createApp returns 404 JSON for unknown routes and does not expose /api/health', async () => {
    const app = createApp({ corsOrigin: 'http://localhost:5173' });

    const healthResponse = await request(app).get('/api/health');
    expect(healthResponse.status).toBe(404);
    expect(healthResponse.body).toEqual({
      error: {
        code: 'NOT_FOUND',
        message: 'Route not found.'
      }
    });
  });
});
