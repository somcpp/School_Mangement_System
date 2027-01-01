/**
 * @file rate-limit.middleware.ts
 * @description Slows down password guessing and form spam. Counts are kept in memory, which is
 * right for the single server this app runs on.
 */
import { rateLimit, ipKeyGenerator, type Options } from 'express-rate-limit';
import { AppError } from '../utils/apiError.js';

const MINUTE = 60_000;

const limit = (message: string, options: Partial<Options>) =>
  rateLimit({
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    handler: (_req, _res, next) => next(new AppError(message, 429, 'TOO_MANY_REQUESTS')),
    ...options,
  });

const signInMessage = 'Too many failed sign-ins. Wait 15 minutes and try again.';

/** One account, from one place: 10 wrong passwords. */
export const limitSignInPerAccount = limit(signInMessage, {
  windowMs: 15 * MINUTE,
  limit: 10,
  skipSuccessfulRequests: true,
  keyGenerator: (req) => `${ipKeyGenerator(req.ip ?? '')}|${String(req.body?.email ?? '').toLowerCase()}`,
});

/** One place, any account. Generous, because a whole school can share one internet address. */
export const limitSignInPerAddress = limit(signInMessage, {
  windowMs: 15 * MINUTE,
  limit: 100,
  skipSuccessfulRequests: true,
});

export const limitRegistration = limit('Too many attempts. Please try again in an hour.', {
  windowMs: 60 * MINUTE,
  limit: 20,
});

/** Wrong guesses of the current password by someone already signed in. */
export const limitPasswordChange = limit('Too many attempts. Wait 15 minutes and try again.', {
  windowMs: 15 * MINUTE,
  limit: 10,
  skipSuccessfulRequests: true,
});
