/**
 * @file origin.middleware.ts
 * @description Stops other websites from making changes with a signed-in person's cookies.
 * Browsers say which site a request came from, and a page cannot fake it. Tools such as Postman
 * send no origin, and they hold no one else's cookies.
 */
import type { NextFunction, Request, Response } from 'express';
import { env } from '../config/env.js';
import { AppError } from '../utils/apiError.js';

export const allowedOrigins = env.CORS_ORIGIN.split(',').map((o) => o.trim());

const READ_ONLY = ['GET', 'HEAD', 'OPTIONS'];

const isSameHost = (origin: string, host?: string) => {
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
};

export const requireKnownOrigin = (req: Request, _res: Response, next: NextFunction) => {
  if (READ_ONLY.includes(req.method)) return next();

  const origin = req.get('origin');
  const isKnown = origin
    ? allowedOrigins.includes(origin) || isSameHost(origin, req.get('host'))
    : req.get('sec-fetch-site') !== 'cross-site';

  return next(isKnown ? undefined : AppError.forbidden('Requests from this website are not allowed', 'UNKNOWN_ORIGIN'));
};
