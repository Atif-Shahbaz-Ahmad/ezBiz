import crypto from 'crypto';
import { Router, type Response } from 'express';
import { OAuth2Client } from 'google-auth-library';
import { z } from 'zod';
import type { ApiResponse, AuthResponse, AuthUser, MessageResponse } from '@ezbiz/types';
import { getEnvConfig } from '../config/env';
import { requireAuth, type AuthenticatedRequest } from '../middleware/auth';
import { AppError } from '../middleware/errorHandler';
import { authRateLimiter } from '../middleware/rateLimiter';
import { UserModel, type IUserDocument } from '../models/User';
import { isEmailConfigured, sendPasswordResetEmail } from '../services/mailer';
import { getJwtSecret, signAccessToken } from '../utils/jwt';
import { logger } from '../utils/logger';

const router = Router();

const RESET_CODE_TTL_MS = 15 * 60 * 1000;
const MAX_RESET_ATTEMPTS = 5;

const emailSchema = z
  .string()
  .trim()
  .email('Please provide a valid email address')
  .toLowerCase();

const newPasswordSchema = z
  .string()
  .min(8, 'Password must be at least 8 characters')
  .max(128, 'Password cannot exceed 128 characters')
  .regex(/[A-Za-z]/, 'Password must include at least one letter')
  .regex(/\d/, 'Password must include at least one number');

const registerSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(80),
  email: emailSchema,
  password: newPasswordSchema,
});

const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, 'Password is required'),
});

const googleSchema = z.object({
  idToken: z.string().min(1, 'Google ID token is required'),
});

const forgotPasswordSchema = z.object({
  email: emailSchema,
});

const resetPasswordSchema = z.object({
  email: emailSchema,
  code: z.string().trim().regex(/^\d{6}$/, 'Reset code must be 6 digits'),
  newPassword: newPasswordSchema,
});

function issueToken(user: IUserDocument): string {
  return signAccessToken({
    sub: user._id.toString(),
    email: user.email,
    tv: user.tokenVersion ?? 0,
  });
}

function hashResetCode(code: string): string {
  return crypto.createHmac('sha256', getJwtSecret()).update(code).digest('hex');
}

function safeEqualHex(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'hex');
  const bufB = Buffer.from(b, 'hex');
  return bufA.length === bufB.length && crypto.timingSafeEqual(bufA, bufB);
}

function clearResetState(user: IUserDocument): void {
  user.passwordResetCodeHash = undefined;
  user.passwordResetExpires = undefined;
  user.passwordResetAttempts = undefined;
}

router.post(
  '/register',
  authRateLimiter,
  async (req, res: Response<ApiResponse<AuthResponse>>, next) => {
    try {
      const parsed = registerSchema.parse(req.body);

      const existing = await UserModel.findOne({ email: parsed.email });
      if (existing) {
        throw new AppError(409, 'EMAIL_ALREADY_EXISTS', 'An account with this email already exists.');
      }

      const user = await UserModel.create({
        name: parsed.name,
        email: parsed.email,
        passwordHash: parsed.password,
        provider: 'local',
      });

      const token = issueToken(user);
      logger.info('User registered', { userId: user._id.toString(), provider: 'local' });

      res.status(201).json({
        success: true,
        data: {
          user: user.toSafeUser(),
          token,
        },
      });
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  '/login',
  authRateLimiter,
  async (req, res: Response<ApiResponse<AuthResponse>>, next) => {
    try {
      const parsed = loginSchema.parse(req.body);

      const user = await UserModel.findOne({ email: parsed.email }).select('+passwordHash');
      if (!user) {
        throw new AppError(401, 'INVALID_CREDENTIALS', 'Invalid email or password.');
      }

      if (user.provider === 'google' && !user.passwordHash) {
        throw new AppError(
          401,
          'USE_GOOGLE_SIGNIN',
          'This account uses Google Sign-In. Please continue with Google.'
        );
      }

      const isMatch = await user.comparePassword(parsed.password);
      if (!isMatch) {
        throw new AppError(401, 'INVALID_CREDENTIALS', 'Invalid email or password.');
      }

      const token = issueToken(user);
      logger.info('User logged in', { userId: user._id.toString(), provider: user.provider });

      res.status(200).json({
        success: true,
        data: {
          user: user.toSafeUser(),
          token,
        },
      });
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  '/google',
  authRateLimiter,
  async (req, res: Response<ApiResponse<AuthResponse>>, next) => {
    try {
      const { googleClientId } = getEnvConfig();
      if (!googleClientId) {
        throw new AppError(
          503,
          'GOOGLE_AUTH_NOT_CONFIGURED',
          'Google Sign-In is not configured on the server.'
        );
      }

      const parsed = googleSchema.parse(req.body);
      const client = new OAuth2Client(googleClientId);
      const ticket = await client.verifyIdToken({
        idToken: parsed.idToken,
        audience: googleClientId,
      });

      const payload = ticket.getPayload();
      if (!payload || !payload.email || !payload.sub) {
        throw new AppError(401, 'INVALID_GOOGLE_TOKEN', 'Unable to verify Google account.');
      }

      const email = payload.email.toLowerCase();
      let user = await UserModel.findOne({ email });

      if (!user) {
        user = await UserModel.create({
          name: payload.name || email.split('@')[0],
          email,
          provider: 'google',
          googleId: payload.sub,
          avatarUrl: payload.picture,
        });
      } else if (!user.googleId) {
        user.googleId = payload.sub;
        if (payload.picture && !user.avatarUrl) {
          user.avatarUrl = payload.picture;
        }
        await user.save();
      }

      const token = issueToken(user);
      logger.info('User authenticated via Google', { userId: user._id.toString() });

      res.status(200).json({
        success: true,
        data: {
          user: user.toSafeUser(),
          token,
        },
      });
    } catch (err) {
      if (err instanceof AppError) {
        next(err);
        return;
      }
      next(new AppError(401, 'INVALID_GOOGLE_TOKEN', 'Google authentication failed.'));
    }
  }
);

/**
 * Stateless JWT logout:
 * Clears client-side session; does not perform server-side token revocation
 * unless a token blocklist/revocation store is added in a future sprint.
 */
router.post('/logout', (_req, res: Response<ApiResponse<{ loggedOut: boolean }>>) => {
  res.status(200).json({
    success: true,
    data: { loggedOut: true },
    message: 'Logged out. Clear the access token on the client.',
  });
});

const GENERIC_RESET_MESSAGE =
  'If an account exists for this email, a 6-digit reset code has been sent.';

/**
 * Sends a 6-digit reset code by email. Always responds with the same generic
 * message so the endpoint cannot be used to discover registered emails.
 */
router.post(
  '/forgot-password',
  authRateLimiter,
  async (req, res: Response<ApiResponse<MessageResponse>>, next) => {
    try {
      const { email } = forgotPasswordSchema.parse(req.body);

      if (!isEmailConfigured()) {
        throw new AppError(
          503,
          'EMAIL_NOT_CONFIGURED',
          'Password reset email is not configured on the server yet. Please contact support.'
        );
      }

      const user = await UserModel.findOne({ email });
      if (user) {
        const code = crypto.randomInt(0, 1_000_000).toString().padStart(6, '0');
        user.passwordResetCodeHash = hashResetCode(code);
        user.passwordResetExpires = new Date(Date.now() + RESET_CODE_TTL_MS);
        user.passwordResetAttempts = 0;
        await user.save();

        try {
          await sendPasswordResetEmail(user.email, user.name, code);
        } catch (mailErr) {
          clearResetState(user);
          await user.save();
          logger.error('Failed to send password reset email', {
            userId: user._id.toString(),
            message: mailErr instanceof Error ? mailErr.message : 'Unknown error',
          });
          throw new AppError(
            502,
            'EMAIL_SEND_FAILED',
            'Unable to send the reset email right now. Please try again later.'
          );
        }

        logger.info('Password reset code issued', { userId: user._id.toString() });
      }

      res.status(200).json({ success: true, data: { message: GENERIC_RESET_MESSAGE } });
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  '/reset-password',
  authRateLimiter,
  async (req, res: Response<ApiResponse<MessageResponse>>, next) => {
    try {
      const { email, code, newPassword } = resetPasswordSchema.parse(req.body);
      const invalidCode = () =>
        new AppError(
          400,
          'INVALID_RESET_CODE',
          'The reset code is invalid or has expired. Please request a new code.'
        );

      const user = await UserModel.findOne({ email }).select(
        '+passwordResetCodeHash +passwordResetExpires +passwordResetAttempts'
      );
      if (!user || !user.passwordResetCodeHash || !user.passwordResetExpires) {
        throw invalidCode();
      }

      const expired = user.passwordResetExpires.getTime() < Date.now();
      const lockedOut = (user.passwordResetAttempts ?? 0) >= MAX_RESET_ATTEMPTS;
      if (expired || lockedOut) {
        clearResetState(user);
        await user.save();
        throw invalidCode();
      }

      if (!safeEqualHex(user.passwordResetCodeHash, hashResetCode(code))) {
        user.passwordResetAttempts = (user.passwordResetAttempts ?? 0) + 1;
        await user.save();
        throw invalidCode();
      }

      user.passwordHash = newPassword; // hashed by the pre-save hook
      user.tokenVersion = (user.tokenVersion ?? 0) + 1; // invalidates old sessions
      clearResetState(user);
      await user.save();

      logger.info('Password reset completed', { userId: user._id.toString() });
      res.status(200).json({
        success: true,
        data: { message: 'Your password has been reset. Please sign in with your new password.' },
      });
    } catch (err) {
      next(err);
    }
  }
);

router.get(
  '/me',
  requireAuth,
  async (req: AuthenticatedRequest, res: Response<ApiResponse<{ user: AuthUser }>>, next) => {
    try {
      const user = await UserModel.findById(req.userId);
      if (!user) {
        throw new AppError(404, 'USER_NOT_FOUND', 'User not found.');
      }

      res.status(200).json({
        success: true,
        data: {
          user: user.toSafeUser(),
        },
      });
    } catch (err) {
      next(err);
    }
  }
);

export default router;
