/**
 * @file payments.service.ts
 * @description Records fee payments: at the school office, from the online checkout, and from
 * Razorpay's own message when the browser never came back.
 */
import { InvoiceStatus, PaymentMethod, Prisma } from '@prisma/client';
import { env } from '../../config/env.js';
import { razorpayInstance, verifyRazorpaySignature } from '../../config/razorpay.js';
import { prisma } from '../../db/prisma.js';
import { AppError } from '../../utils/apiError.js';
import { fromPaise, money, toPaise } from '../../utils/money.js';
import { takeNumbers } from '../../utils/numbering.js';
import { assertCanAccessStudent, type Requester } from '../students/student-access.js';
import type { CollectPaymentInput, CreateFeeOrderInput, VerifyFeePaymentInput } from './finance.schema.js';

interface NewPayment {
  invoiceId: string;
  amount: Prisma.Decimal;
  paymentMethod: PaymentMethod;
  transactionRef?: string | null;
  /** Set for online payments. The database allows each one only once. */
  gatewayPaymentId?: string;
  remarks?: string | null;
  paidAt?: Date;
  /** Empty when Razorpay told us about the payment. */
  actorUserId: string | null;
}

interface OnlinePayment {
  invoiceId: string;
  orderId: string;
  paymentId: string;
  amount: Prisma.Decimal;
  actorUserId: string | null;
}

const isDuplicate = (error: unknown) =>
  error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002';

const findOnlinePayment = async (schoolId: string, invoiceId: string, gatewayPaymentId: string) => {
  const payment = await prisma.feePayment.findFirst({
    where: { gatewayPaymentId },
    include: { feeInvoice: true },
  });
  if (!payment) return null;
  if (payment.schoolId !== schoolId || payment.feeInvoiceId !== invoiceId) {
    throw AppError.conflict('This payment has already been used for another bill');
  }
  const { feeInvoice, ...rest } = payment;
  return { payment: rest, invoice: feeInvoice };
};

export class PaymentsService {
  /** Payment taken at the school office. */
  static async collectPayment(schoolId: string, input: CollectPaymentInput, actorUserId: string) {
    return PaymentsService.record(schoolId, {
      invoiceId: input.feeInvoiceId,
      amount: money(input.amount),
      paymentMethod: input.paymentMethod,
      transactionRef: input.transactionRef,
      remarks: input.remarks,
      paidAt: input.paidAt ? new Date(input.paidAt) : undefined,
      actorUserId,
    });
  }

  /**
   * Adds the payment and updates the bill. The bill's row is locked first, so a second payment
   * waits for this one to finish and then sees the new balance.
   */
  private static async record(schoolId: string, input: NewPayment) {
    return prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT "id" FROM "FeeInvoice" WHERE "id" = ${input.invoiceId} AND "schoolId" = ${schoolId} FOR UPDATE`;
      const invoice = await tx.feeInvoice.findFirst({ where: { id: input.invoiceId, schoolId } });
      if (!invoice) throw AppError.notFound('Fee invoice not found');

      const due = money(invoice.totalAmount).minus(invoice.discountAmount).minus(invoice.paidAmount);
      const isOnline = Boolean(input.gatewayPaymentId);
      const isVoid = invoice.status === InvoiceStatus.VOID;
      const extra = isVoid ? input.amount : Prisma.Decimal.max(0, input.amount.minus(due));

      // At the office we can refuse. Online, the family's money has already moved, so the payment
      // is always recorded and the extra is marked for refund.
      if (!isOnline) {
        if (isVoid) throw AppError.badRequest('This bill was cancelled');
        if (due.lessThanOrEqualTo(0)) throw AppError.badRequest('This bill is already paid');
        if (extra.greaterThan(0)) {
          throw AppError.badRequest(`The payment of ₹${input.amount} is more than the ₹${due} still due`);
        }
      }

      const [receiptNumber] = await takeNumbers(tx, schoolId, 'REC');
      const payment = await tx.feePayment.create({
        data: {
          schoolId,
          feeInvoiceId: invoice.id,
          studentId: invoice.studentId,
          receiptNumber,
          amount: input.amount,
          paymentMethod: input.paymentMethod,
          transactionRef: input.transactionRef || null,
          gatewayPaymentId: input.gatewayPaymentId ?? null,
          remarks: extra.greaterThan(0)
            ? `Refund ₹${extra}: paid more than was due. ${input.remarks ?? ''}`.trim()
            : input.remarks || null,
          paidAt: input.paidAt ?? new Date(),
        },
      });

      const balance = Prisma.Decimal.max(0, due.minus(input.amount));
      const updatedInvoice = await tx.feeInvoice.update({
        where: { id: invoice.id, schoolId },
        data: {
          paidAmount: money(invoice.paidAmount).plus(input.amount),
          ...(!isVoid && {
            balanceAmount: balance,
            status: balance.isZero() ? InvoiceStatus.PAID : InvoiceStatus.PARTIAL,
          }),
        },
      });

      await tx.auditLog.create({
        data: {
          schoolId,
          userId: input.actorUserId,
          action: extra.greaterThan(0) ? 'FEE_OVERPAID' : 'FEE_PAYMENT_COLLECTED',
          entity: 'FeePayment',
          entityId: payment.id,
          details: {
            receiptNumber,
            amount: input.amount.toFixed(2),
            invoiceId: invoice.id,
            newStatus: updatedInvoice.status,
            ...(extra.greaterThan(0) && { refundDue: extra.toFixed(2) }),
          },
        },
      });

      return { payment, invoice: updatedInvoice };
    });
  }

  /** Start an online payment. */
  static async createFeeOrder(schoolId: string, input: CreateFeeOrderInput, requester?: Requester) {
    if (!razorpayInstance || !env.RAZORPAY_KEY_ID) {
      throw AppError.badRequest('Online payment is not set up for this school yet');
    }

    const invoice = await prisma.feeInvoice.findFirst({ where: { id: input.feeInvoiceId, schoolId } });
    if (!invoice) throw AppError.notFound('Fee invoice not found');
    await assertCanAccessStudent(schoolId, requester, invoice.studentId);

    if (invoice.status === InvoiceStatus.VOID) throw AppError.badRequest('This bill was cancelled');
    if (money(input.amount).greaterThan(invoice.balanceAmount)) {
      throw AppError.badRequest(`The payment of ₹${input.amount} is more than the ₹${invoice.balanceAmount} still due`);
    }

    const order = await razorpayInstance.orders.create({
      amount: toPaise(input.amount),
      currency: 'INR',
      receipt: `inv_${invoice.id.slice(0, 8)}`,
      notes: { schoolId, invoiceId: invoice.id, invoiceNumber: invoice.invoiceNumber },
    });

    return {
      orderId: order.id,
      amount: order.amount,
      currency: order.currency,
      keyId: env.RAZORPAY_KEY_ID,
      feeInvoiceId: invoice.id,
      invoiceNumber: invoice.invoiceNumber,
    };
  }

  /** The browser came back from the checkout. */
  static async verifyOnlinePayment(
    schoolId: string,
    input: VerifyFeePaymentInput,
    actorUserId: string,
    requester?: Requester
  ) {
    if (!verifyRazorpaySignature(input.razorpayOrderId, input.razorpayPaymentId, input.razorpaySignature)) {
      throw AppError.badRequest('Invalid Razorpay payment signature');
    }
    if (!razorpayInstance) throw AppError.badRequest('Online payment is not set up for this school yet');

    // The signature only proves the order and payment ids. Amount and bill come from the order
    // we created, never from the browser.
    const order = await razorpayInstance.orders.fetch(input.razorpayOrderId);
    const notes = (order.notes ?? {}) as Record<string, string | number | undefined>;
    if (notes.invoiceId !== input.feeInvoiceId || notes.schoolId !== schoolId) {
      throw AppError.badRequest('This payment does not belong to the selected invoice');
    }

    const invoice = await prisma.feeInvoice.findFirst({
      where: { id: input.feeInvoiceId, schoolId },
      select: { studentId: true },
    });
    if (!invoice) throw AppError.notFound('Fee invoice not found');
    await assertCanAccessStudent(schoolId, requester, invoice.studentId);

    return PaymentsService.recordOnline(schoolId, {
      invoiceId: input.feeInvoiceId,
      orderId: input.razorpayOrderId,
      paymentId: input.razorpayPaymentId,
      amount: fromPaise(order.amount),
      actorUserId,
    });
  }

  /**
   * Records an online payment once. The browser and Razorpay both report the same payment, in
   * either order, and the second report gets the record the first one made.
   */
  static async recordOnline(schoolId: string, online: OnlinePayment) {
    if (!online.amount.isFinite() || online.amount.lessThanOrEqualTo(0)) {
      throw AppError.badRequest('Invalid order amount');
    }
    const existing = await findOnlinePayment(schoolId, online.invoiceId, online.paymentId);
    if (existing) return existing;

    try {
      return await PaymentsService.record(schoolId, {
        invoiceId: online.invoiceId,
        amount: online.amount,
        paymentMethod: PaymentMethod.ONLINE,
        transactionRef: online.paymentId,
        gatewayPaymentId: online.paymentId,
        remarks: `Paid online (order ${online.orderId})`,
        actorUserId: online.actorUserId,
      });
    } catch (error) {
      if (!isDuplicate(error)) throw error;
      const recorded = await findOnlinePayment(schoolId, online.invoiceId, online.paymentId);
      if (!recorded) throw error;
      return recorded;
    }
  }
}
