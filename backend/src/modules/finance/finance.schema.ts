/**
 * @file finance.schema.ts
 * @description Zod validation schemas for School Fee Structures, Invoices, and Payments.
 */

import { z } from 'zod';
import { InvoiceStatus, PaymentMethod } from '@prisma/client';
import { amountSchema } from '../../utils/money.js';

export const createFeeStructureSchema = z.object({
  body: z.object({
    academicYearId: z.string().uuid('Invalid academicYearId'),
    classId: z.string().uuid('Invalid classId'),
    name: z.string().min(2, 'e.g. Annual Tuition Fee 2026'),
    frequency: z.enum(['ONE_TIME', 'MONTHLY', 'QUARTERLY', 'ANNUALLY']).default('ONE_TIME'),
    dueDate: z.string().datetime().or(z.string().regex(/^\d{4}-\d{2}-\d{2}$/)).optional(),
    items: z
      .array(
        z.object({
          name: z.string().min(1, 'Item name is required (e.g. Tuition, Lab, Sports)'),
          amount: amountSchema('Item amount must be more than zero'),
        })
      )
      .min(1, 'At least one fee breakdown item is required'),
  }),
});

export const listInvoicesSchema = z.object({
  query: z.object({
    page: z.string().optional(),
    pageSize: z.string().optional(),
    studentId: z.string().uuid().optional(),
    academicYearId: z.string().uuid().optional(),
    status: z.nativeEnum(InvoiceStatus).optional(),
    /** PAID in full, OVERDUE (past its date with money left), or OPEN (money left, not late yet). */
    state: z.enum(['PAID', 'OPEN', 'OVERDUE']).optional(),
    search: z.string().max(100).optional(),
  }),
});

export const generateInvoicesSchema = z.object({
  body: z.object({
    academicYearId: z.string().uuid(),
    feeStructureId: z.string().uuid(),
    classId: z.string().uuid(),
    sectionId: z.string().uuid().optional(), // If omitted, generates for whole class
    dueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Due date must be YYYY-MM-DD'),
  }),
});

export const collectPaymentSchema = z.object({
  body: z.object({
    feeInvoiceId: z.string().uuid('Invalid feeInvoiceId'),
    amount: amountSchema('Payment amount must be more than zero'),
    paymentMethod: z.nativeEnum(PaymentMethod).default(PaymentMethod.CASH),
    transactionRef: z.string().optional(),
    remarks: z.string().optional(),
    paidAt: z.string().datetime().or(z.string().regex(/^\d{4}-\d{2}-\d{2}$/)).optional(),
  }),
});

export const createFeeOrderSchema = z.object({
  body: z.object({
    feeInvoiceId: z.string().uuid('Invalid feeInvoiceId'),
    amount: amountSchema('Payment amount must be more than zero'),
  }),
});

export const verifyFeePaymentSchema = z.object({
  body: z.object({
    feeInvoiceId: z.string().uuid('Invalid feeInvoiceId'),
    razorpayOrderId: z.string().min(1, 'Razorpay order ID required'),
    razorpayPaymentId: z.string().min(1, 'Razorpay payment ID required'),
    razorpaySignature: z.string().min(1, 'Razorpay signature required'),
  }),
});

export type CreateFeeStructureInput = z.infer<typeof createFeeStructureSchema>['body'];
export type InvoiceFilters = Omit<z.infer<typeof listInvoicesSchema>['query'], 'page' | 'pageSize'>;
export type GenerateInvoicesInput = z.infer<typeof generateInvoicesSchema>['body'];
export type CollectPaymentInput = z.infer<typeof collectPaymentSchema>['body'];
export type CreateFeeOrderInput = z.infer<typeof createFeeOrderSchema>['body'];
export type VerifyFeePaymentInput = z.infer<typeof verifyFeePaymentSchema>['body'];
