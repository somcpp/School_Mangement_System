/**
 * @file jwt.ts
 * @description JWT signing, verification, and cookie configuration helper for Access and Refresh tokens.
 */

import crypto from 'crypto';
import jwt, { SignOptions } from 'jsonwebtoken';
import { CookieOptions, Response } from 'express';
import { env } from '../config/env.js';
import { UserRole } from '@prisma/client';

export interface TokenPayload {
  userId: string;
  email: string;
  role: UserRole;
  schoolId: string | null;
}

export const signAccessToken = (payload: TokenPayload): string => {
  const options: SignOptions = {
    expiresIn: env.JWT_ACCESS_EXPIRES_IN as jwt.SignOptions['expiresIn'],
  };
  return jwt.sign(payload, env.JWT_ACCESS_SECRET, options);
};

export const signRefreshToken = (payload: TokenPayload): string => {
  const options: SignOptions = {
    expiresIn: env.JWT_REFRESH_EXPIRES_IN as jwt.SignOptions['expiresIn'],
    // Makes every token different, even two made for one person in the same second
    jwtid: crypto.randomUUID(),
  };
  return jwt.sign(payload, env.JWT_REFRESH_SECRET, options);
};

export const verifyAccessToken = (token: string): TokenPayload => {
  return jwt.verify(token, env.JWT_ACCESS_SECRET, { algorithms: ['HS256'] }) as TokenPayload;
};

export const verifyRefreshToken = (token: string): TokenPayload & { exp: number } => {
  return jwt.verify(token, env.JWT_REFRESH_SECRET, { algorithms: ['HS256'] }) as TokenPayload & { exp: number };
};

/**
 * Standard cookie configuration for HttpOnly JWT storage
 */
export const getCookieOptions = (isRefresh = false): CookieOptions => {
  const isProd = env.NODE_ENV === 'production';
  return {
    httpOnly: true,
    secure: isProd,
    sameSite: isProd ? 'none' : 'lax',
    maxAge: isRefresh
      ? 7 * 24 * 60 * 60 * 1000 // 7 days
      : 15 * 60 * 1000,          // 15 minutes
    path: '/',
  };
};

/**
 * Helper to set HttpOnly cookies on response
 */
export const setAuthCookies = (
  res: Response,
  accessToken: string,
  refreshToken: string
) => {
  res.cookie('accessToken', accessToken, getCookieOptions(false));
  res.cookie('refreshToken', refreshToken, getCookieOptions(true));
};

/**
 * Helper to clear HttpOnly cookies on logout
 */
export const clearAuthCookies = (res: Response) => {
  // Browsers only remove a cookie when these match the ones it was set with
  const { httpOnly, secure, sameSite, path } = getCookieOptions();
  res.clearCookie('accessToken', { httpOnly, secure, sameSite, path });
  res.clearCookie('refreshToken', { httpOnly, secure, sameSite, path });
};
