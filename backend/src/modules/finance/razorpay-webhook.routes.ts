/**
 * @file razorpay-webhook.routes.ts
 * @description Receives Razorpay's message that an order was paid, so a fee is recorded even if
 * the parent closed the browser. In the Razorpay dashboard, point a webhook for the `order.paid`
 * event at `<API>/webhooks/razorpay` and put its secret in RAZORPAY_WEBHOOK_SECRET.
 *
 * Mounted before the JSON parser, because the signature covers the exact bytes that were sent.
 */
import { Router, raw } from 'express';
import { z } from 'zod';
import { verifyWebhookSignature } from '../../config/razorpay.js';
import { AppError } from '../../utils/apiError.js';
import { fromPaise } from '../../utils/money.js';
import { PaymentsService } from './payments.service.js';

const feeOrderPaid = z.object({
  event: z.literal('order.paid'),
  payload: z.object({
    order: z.object({
      entity: z.object({
        id: z.string(),
        notes: z.object({ schoolId: z.string().uuid(), invoiceId: z.string().uuid() }),
      }),
    }),
    payment: z.object({
      entity: z.object({ id: z.string(), amount: z.number().int().positive() }),
    }),
  }),
});

export const razorpayWebhookRoutes = Router();

razorpayWebhookRoutes.post('/', raw({ type: 'application/json', limit: '1mb' }), async (req, res, next) => {
  try {
    const signature = req.get('x-razorpay-signature');
    if (!Buffer.isBuffer(req.body) || !signature || !verifyWebhookSignature(req.body, signature)) {
      throw AppError.badRequest('Invalid webhook signature');
    }

    let body: unknown;
    try {
      body = JSON.parse(req.body.toString('utf8'));
    } catch {
      throw AppError.badRequest('Invalid webhook body');
    }

    // Other events, and orders that are not for fees, need no action.
    const parsed = feeOrderPaid.safeParse(body);
    if (!parsed.success) return res.status(200).json({ success: true, data: { handled: false } });

    const { order, payment } = parsed.data.payload;
    await PaymentsService.recordOnline(order.entity.notes.schoolId, {
      invoiceId: order.entity.notes.invoiceId,
      orderId: order.entity.id,
      paymentId: payment.entity.id,
      amount: fromPaise(payment.entity.amount),
      actorUserId: null,
    });
    return res.status(200).json({ success: true, data: { handled: true } });
  } catch (error) {
    next(error);
  }
});
