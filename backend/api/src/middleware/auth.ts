import type { NextFunction, Request, Response } from 'express';
import { UserModel } from '../models/User';
import { verifyAccessToken } from '../utils/jwt';
import { AppError } from './errorHandler';

export interface AuthenticatedRequest extends Request {
  userId?: string;
  user?: {
    id: string;
  };
}

export async function requireAuth(
  req: AuthenticatedRequest,
  _res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      throw new AppError(401, 'UNAUTHORIZED', 'Authentication token is required.');
    }

    const token = authHeader.slice('Bearer '.length).trim();
    if (!token) {
      throw new AppError(401, 'UNAUTHORIZED', 'Authentication token is required.');
    }

    const payload = verifyAccessToken(token);
    const user = await UserModel.findById(payload.sub).select('tokenVersion');
    if (!user) {
      throw new AppError(401, 'UNAUTHORIZED', 'User account no longer exists.');
    }

    if ((user.tokenVersion ?? 0) !== payload.tv) {
      throw new AppError(401, 'SESSION_EXPIRED', 'Your session has expired. Please sign in again.');
    }

    req.userId = payload.sub;
    req.user = { id: payload.sub };
    next();
  } catch (err) {
    if (err instanceof AppError) {
      next(err);
      return;
    }
    next(new AppError(401, 'INVALID_TOKEN', 'Invalid or expired authentication token.'));
  }
}
