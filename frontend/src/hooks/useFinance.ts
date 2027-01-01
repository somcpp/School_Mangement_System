/**
 * @file useFinance.ts
 * @description Fees: totals, invoices, fee plans, and taking or making a payment.
 */

import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { financeService } from '../services';
import type { CreateFeePlanInput, FeeInvoice, InvoiceQuery } from '../types';
import { openRazorpayModal } from '../utils/razorpay';
import { PARENT_KEYS } from './useParent';

export const FINANCE_KEYS = {
  all: ['finance'] as const,
  overview: (yearId?: string) => [...FINANCE_KEYS.all, 'overview', yearId] as const,
  invoices: (params: InvoiceQuery) => [...FINANCE_KEYS.all, 'invoices', params] as const,
  plans: (yearId?: string) => [...FINANCE_KEYS.all, 'plans', yearId] as const,
};

const fresh = { staleTime: 1000 * 60 * 2 };

export const useFeeOverview = (yearId?: string, enabled = true) =>
  useQuery({ queryKey: FINANCE_KEYS.overview(yearId), queryFn: () => financeService.getOverview(yearId), enabled, ...fresh });

export const useInvoices = (params: InvoiceQuery, enabled = true) =>
  useQuery({
    queryKey: FINANCE_KEYS.invoices(params),
    queryFn: () => financeService.getInvoices(params),
    placeholderData: keepPreviousData,
    enabled,
    ...fresh,
  });

/** One student's own invoices. The server checks that the signed-in person may see them. */
export const useStudentInvoices = (studentId?: string) => {
  const params: InvoiceQuery = { studentId, pageSize: 100 };
  return useQuery({
    queryKey: FINANCE_KEYS.invoices(params),
    queryFn: () => financeService.getInvoices(params),
    enabled: Boolean(studentId),
    select: (d) => d.invoices.filter((i) => i.status !== 'VOID').sort((a, b) => a.dueDate.localeCompare(b.dueDate)),
    ...fresh,
  });
};

export const useFeePlans = (yearId?: string, enabled = true) =>
  useQuery({ queryKey: FINANCE_KEYS.plans(yearId), queryFn: () => financeService.getPlans(yearId), enabled, ...fresh });

const useRefreshFees = () => {
  const queryClient = useQueryClient();
  return () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: FINANCE_KEYS.all }),
      queryClient.invalidateQueries({ queryKey: PARENT_KEYS.all }),
    ]);
};

export const useCollectPayment = () =>
  useMutation({ mutationFn: financeService.collectPayment, onSuccess: useRefreshFees() });

export const useGenerateInvoices = () =>
  useMutation({ mutationFn: financeService.generateInvoices, onSuccess: useRefreshFees() });

/** Saves the fee, then bills the class. The two are separate, so the plan can be billed again if the second part fails. */
export const useCreateFeePlan = () => {
  const refresh = useRefreshFees();
  return useMutation({
    mutationFn: async (plan: CreateFeePlanInput) => {
      const { id } = await financeService.createPlan(plan);
      try {
        const { academicYearId, classId, dueDate } = plan;
        const { generatedCount } = await financeService.generateInvoices({ academicYearId, classId, dueDate, feeStructureId: id });
        return { billed: generatedCount, billingError: null };
      } catch (error) {
        return { billed: 0, billingError: error };
      }
    },
    onSuccess: refresh,
  });
};

/**
 * Pays an invoice online: the server makes the order, Razorpay takes the money, and the server
 * checks the result before anything is marked paid. Resolves to false when the person closes it.
 */
export const usePayOnline = () => {
  const refresh = useRefreshFees();
  return useMutation({
    mutationFn: async ({ invoice, payer }: { invoice: FeeInvoice; payer: { name?: string; email?: string; school?: string } }) => {
      const order = await financeService.createOrder(invoice.id, invoice.balanceAmount);
      if (!order?.orderId || !order.keyId) {
        throw new Error('Online payments are not available right now. Please pay at the school office.');
      }
      let paid;
      try {
        paid = await openRazorpayModal({
          key: order.keyId,
          amount: order.amount,
          name: payer.school ?? 'School fees',
          description: `${invoice.feeType}, ${invoice.invoiceNumber}`,
          order_id: order.orderId,
          prefill: { name: payer.name, email: payer.email },
        });
      } catch (error) {
        if (error instanceof Error && error.message.includes('cancelled')) return false;
        throw error;
      }
      await financeService.verifyPayment({
        feeInvoiceId: invoice.id,
        razorpayOrderId: paid.razorpay_order_id,
        razorpayPaymentId: paid.razorpay_payment_id,
        razorpaySignature: paid.razorpay_signature,
      });
      return true;
    },
    onSuccess: (paid) => (paid ? refresh() : undefined),
  });
};
