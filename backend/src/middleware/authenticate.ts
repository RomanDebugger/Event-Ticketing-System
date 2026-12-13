import type { PrismaClient } from '@prisma/client';
import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import { UnauthorizedError } from '../errors/app-error';

const tokenPayloadSchema = z.object({
  sub: z.string().uuid()
});

function extractBearerToken(authorizationHeader: string | undefined): string {
  if (!authorizationHeader) {
    throw new UnauthorizedError('Authentication required.', 'UNAUTHORIZED');
  }

  const match = /^Bearer\s+(\S+)$/i.exec(authorizationHeader.trim());
  if (!match?.[1]) {
    throw new UnauthorizedError('Authentication required.', 'UNAUTHORIZED');
  }

  return match[1];
}

export function authenticate(prisma: PrismaClient, jwtSecret: string) {
  return async (req: Request, _res: Response, next: NextFunction): Promise<void> => {
    try {
      const token = extractBearerToken(req.headers.authorization);

      let rawPayload: unknown;
      try {
        rawPayload = jwt.verify(token, jwtSecret);
      } catch (error) {
        if (error instanceof jwt.TokenExpiredError) {
          throw new UnauthorizedError('Authentication token has expired.', 'TOKEN_EXPIRED');
        }
        throw new UnauthorizedError('Invalid authentication token.', 'INVALID_TOKEN');
      }

      const parsedPayload = tokenPayloadSchema.safeParse(rawPayload);
      if (!parsedPayload.success) {
        throw new UnauthorizedError('Invalid authentication token.', 'INVALID_TOKEN');
      }

      // Resolve the authoritative user record from PostgreSQL so stale or forged
      // role claims inside the token cannot grant unauthorized privileges.
      const user = await prisma.user.findUnique({
        where: { id: parsedPayload.data.sub },
        select: {
          id: true,
          name: true,
          email: true,
          role: true
        }
      });

      if (!user) {
        throw new UnauthorizedError('Invalid authentication token.', 'INVALID_TOKEN');
      }

      req.user = user;
      next();
    } catch (error) {
      next(error);
    }
  };
}
