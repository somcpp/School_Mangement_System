/**
 * @file razorpay.ts
 * @description Centralized Razorpay client initialization and signature verification utility.
 */

import Razorpay from 'razorpay';
import crypto from 'crypto';
import { env } from './env.js';

export const isRazorpayConfigured = Boolean(env.RAZORPAY_KEY_ID && env.RAZORPAY_KEY_SECRET);

export const razorpayInstance = isRazorpayConfigured
  ? new Razorpay({
      key_id: env.RAZORPAY_KEY_ID!,
      key_secret: env.RAZORPAY_KEY_SECRET!,
    })
  : null;

/** Compares without revealing, through timing, how much of the signature matched. */
const sameSignature = (expected: string, received: string) => {
  const a = Buffer.from(expected);
  const b = Buffer.from(received);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
};

/**
 * Verify Razorpay HMAC SHA256 payment signature.
 */
export const verifyRazorpaySignature = (
  orderId: string,
  paymentId: string,
  signature: string
): boolean => {
  if (!env.RAZORPAY_KEY_SECRET) return false;
  const generatedSignature = crypto
    .createHmac('sha256', env.RAZORPAY_KEY_SECRET)
    .update(`${orderId}|${paymentId}`)
    .digest('hex');
  return sameSignature(generatedSignature, signature);
};

/**
 * Verify a webhook. Its secret is separate from the API key and covers the raw request body.
 */
export const verifyWebhookSignature = (rawBody: Buffer, signature: string): boolean => {
  if (!env.RAZORPAY_WEBHOOK_SECRET) return false;
  const expected = crypto.createHmac('sha256', env.RAZORPAY_WEBHOOK_SECRET).update(rawBody).digest('hex');
  return sameSignature(expected, signature);
};
