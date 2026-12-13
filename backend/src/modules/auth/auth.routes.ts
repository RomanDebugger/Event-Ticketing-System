import { Router } from 'express';
import { validate } from '../../middleware/validate';
import { createAuthController } from './auth.controller';
import { loginSchema, registerSchema } from './auth.schema';
import type { AuthService } from './auth.service';

export function createAuthRouter(authService: AuthService): Router {
  const router = Router();
  const controller = createAuthController(authService);

  router.post('/register', validate({ body: registerSchema }), controller.register);
  router.post('/login', validate({ body: loginSchema }), controller.login);

  return router;
}
