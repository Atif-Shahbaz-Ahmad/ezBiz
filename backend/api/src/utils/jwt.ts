import jwt, { SignOptions } from 'jsonwebtoken';
import { getEnvConfig } from '../config/env';

export interface JwtPayload {
  sub: string;
  email: string;
  /** Token version; must match the user's current tokenVersion. */
  tv: number;
}

export function getJwtSecret(): string {
  const { jwtSecret } = getEnvConfig();
  const secret = jwtSecret || (process.env.NODE_ENV === 'test' ? 'test-jwt-secret' : '');
  if (!secret) {
    throw new Error('JWT_SECRET is not configured.');
  }
  return secret;
}

export function signAccessToken(payload: JwtPayload): string {
  const { jwtExpiresIn } = getEnvConfig();
  return jwt.sign(payload, getJwtSecret(), {
    expiresIn: jwtExpiresIn as SignOptions['expiresIn'],
  });
}

export function verifyAccessToken(token: string): JwtPayload {
  const decoded = jwt.verify(token, getJwtSecret());
  if (typeof decoded === 'string' || !decoded.sub || !decoded.email) {
    throw new Error('Invalid token payload');
  }

  return {
    sub: String(decoded.sub),
    email: String(decoded.email),
    tv: typeof decoded.tv === 'number' ? decoded.tv : 0,
  };
}
