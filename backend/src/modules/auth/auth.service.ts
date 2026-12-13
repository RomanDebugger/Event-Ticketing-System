import { Prisma, UserRole, type PrismaClient, type User } from '@prisma/client';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { ConflictError, UnauthorizedError } from '../../errors/app-error';
import type { LoginInput, RegisterInput } from './auth.schema';

export interface PublicUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  createdAt: string;
}

export interface LoginResult {
  token: string;
  user: PublicUser;
}

export interface AuthServiceDeps {
  prisma: PrismaClient;
  jwtSecret: string;
  jwtExpiresIn: string;
  bcryptSaltRounds: number;
}

function toPublicUser(user: User): PublicUser {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    createdAt: user.createdAt.toISOString()
  };
}

export function createAuthService(deps: AuthServiceDeps) {
  const { prisma, jwtSecret, jwtExpiresIn, bcryptSaltRounds } = deps;

  return {
    async register(input: RegisterInput): Promise<PublicUser> {
      const normalizedEmail = input.email.trim().toLowerCase();

      const existing = await prisma.user.findUnique({
        where: { email: normalizedEmail },
        select: { id: true }
      });

      if (existing) {
        throw new ConflictError(
          'EMAIL_ALREADY_EXISTS',
          'An account with this email already exists.'
        );
      }

      const passwordHash = await bcrypt.hash(input.password, bcryptSaltRounds);

      try {
        const user = await prisma.user.create({
          data: {
            name: input.name.trim(),
            email: normalizedEmail,
            passwordHash,
            role: UserRole.USER
          }
        });
        return toPublicUser(user);
      } catch (error) {
        if (
          error instanceof Prisma.PrismaClientKnownRequestError &&
          error.code === 'P2002'
        ) {
          throw new ConflictError(
            'EMAIL_ALREADY_EXISTS',
            'An account with this email already exists.'
          );
        }
        throw error;
      }
    },

    async login(input: LoginInput): Promise<LoginResult> {
      const normalizedEmail = input.email.trim().toLowerCase();

      const user = await prisma.user.findUnique({
        where: { email: normalizedEmail }
      });

      if (!user) {
        throw new UnauthorizedError('Invalid email or password.', 'INVALID_CREDENTIALS');
      }

      const passwordValid = await bcrypt.compare(input.password, user.passwordHash);
      if (!passwordValid) {
        throw new UnauthorizedError('Invalid email or password.', 'INVALID_CREDENTIALS');
      }

      const token = jwt.sign(
        { sub: user.id, role: user.role },
        jwtSecret,
        { expiresIn: jwtExpiresIn as jwt.SignOptions['expiresIn'] }
      );

      return {
        token,
        user: toPublicUser(user)
      };
    }
  };
}

export type AuthService = ReturnType<typeof createAuthService>;
