import { Prisma } from '@prisma/client';
import type { NextFunction, Request, Response } from 'express';
import { ZodError } from 'zod';
import { AppError } from '../errors/app-error';

interface ErrorBody {
  error: {
    code: string;
    message: string;
  };
}

function sendError(res: Response, statusCode: number, code: string, message: string): void {
  const payload: ErrorBody = {
    error: { code, message }
  };
  res.status(statusCode).json(payload);
}

function isMalformedJsonError(error: unknown): boolean {
  return (
    error instanceof SyntaxError &&
    'status' in error &&
    (error as { status?: number; type?: string }).status === 400 &&
    (error as { type?: string }).type === 'entity.parse.failed'
  );
}

function formatZodError(error: ZodError): string {
  return error.issues
    .map((issue) => {
      const path = issue.path.join('.');
      return path ? `${path}: ${issue.message}` : issue.message;
    })
    .join('; ');
}

export function notFoundHandler(_req: Request, res: Response): void {
  sendError(res, 404, 'NOT_FOUND', 'Route not found.');
}

export function errorHandler(
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction
): void {
  if (err instanceof AppError) {
    sendError(res, err.statusCode, err.code, err.message);
    return;
  }

  if (err instanceof ZodError) {
    sendError(res, 400, 'VALIDATION_ERROR', formatZodError(err));
    return;
  }

  if (isMalformedJsonError(err)) {
    sendError(res, 400, 'INVALID_JSON', 'Malformed JSON request body.');
    return;
  }

  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (err.code === 'P2002') {
      sendError(
        res,
        409,
        'UNIQUE_CONSTRAINT_VIOLATION',
        'A record with this unique value already exists.'
      );
      return;
    }
    if (err.code === 'P2003') {
      sendError(
        res,
        409,
        'FOREIGN_KEY_CONFLICT',
        'Operation violates a related record constraint.'
      );
      return;
    }
    if (err.code === 'P2025') {
      sendError(res, 404, 'NOT_FOUND', 'Requested record was not found.');
      return;
    }
  }

  console.error('Unhandled error:', err);
  sendError(res, 500, 'INTERNAL_SERVER_ERROR', 'An unexpected error occurred.');
}
