/**
 * @file finance.service.ts
 * @description API calls for fees: totals, invoices, fee plans and payments.
 */

import { api } from '../lib/api';
import type {
  CollectPaymentInput, CreateFeePlanInput, FeeInvoice, FeeOverview, FeePlan, GenerateInvoicesInput, InvoiceQuery,
} from '../types';

export interface FeeOrder {
  orderId: string;
  keyId: string;
  /** In paise, set by the server. */
  amount: number;
}

export const financeService = {
  getOverview: async (academicYearId?: string): Promise<FeeOverview> =>
    (await api.get('/finance/overview', { params: { academicYearId } })).data.data,

  getInvoices: async (params: InvoiceQuery): Promise<{ invoices: FeeInvoice[]; total: number }> => {
    const { data } = await api.get('/finance/invoices', { params });
    return { invoices: data.data, total: data.meta?.total ?? data.data.length };
  },

  getPlans: async (academicYearId?: string): Promise<FeePlan[]> =>
    (await api.get('/finance/structures', { params: { academicYearId } })).data.data,

  /** A payment taken at the school office. */
  collectPayment: async (data: CollectPaymentInput): Promise<void> => {
    await api.post('/finance/payments/collect', data);
  },

  createPlan: async (data: CreateFeePlanInput): Promise<{ id: string }> => (await api.post('/finance/structures', data)).data.data,

  /** Bills every student of the class who does not have this fee yet. */
  generateInvoices: async (data: GenerateInvoicesInput): Promise<{ generatedCount: number }> =>
    (await api.post('/finance/invoices/generate', data)).data.data,

  createOrder: async (feeInvoiceId: string, amount: number): Promise<FeeOrder> =>
    (await api.post('/finance/payments/create-order', { feeInvoiceId, amount })).data.data,

  verifyPayment: async (data: {
    feeInvoiceId: string;
    razorpayOrderId: string;
    razorpayPaymentId: string;
    razorpaySignature: string;
  }): Promise<void> => {
    await api.post('/finance/payments/verify', data);
  },
};
