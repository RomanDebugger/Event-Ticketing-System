import type { NextFunction, Request, Response } from 'express';
import type { LoginInput, RegisterInput } from './auth.schema';
import type { AuthService } from './auth.service';

export function createAuthController(authService: AuthService) {
  return {
    async register(req: Request, res: Response, next: NextFunction): Promise<void> {
      try {
        const user = await authService.register(req.body as RegisterInput);
        res.status(201).json({ user });
      } catch (error) {
        next(error);
      }
    },

    async login(req: Request, res: Response, next: NextFunction): Promise<void> {
      try {
        const result = await authService.login(req.body as LoginInput);
        res.status(200).json(result);
      } catch (error) {
        next(error);
      }
    }
  };
}
