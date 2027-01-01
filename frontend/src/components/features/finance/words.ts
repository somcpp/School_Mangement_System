/** Names for how a fee was paid and where an invoice stands. */
import type { FeeInvoice, PaymentMethod } from '../../../types';

export const METHODS: Record<PaymentMethod, string> = {
  CASH: 'Cash',
  UPI: 'UPI',
  CARD: 'Card',
  BANK_TRANSFER: 'Bank transfer',
  CHEQUE: 'Cheque',
  ONLINE: 'Online',
};

export const standing = (invoice: FeeInvoice): { text: string; tone: 'ok' | 'risk' | 'quiet' | 'accent' } => {
  if (invoice.status === 'VOID') return { text: 'Cancelled', tone: 'quiet' };
  if (invoice.balanceAmount <= 0) return { text: 'Paid', tone: 'ok' };
  if (invoice.overdue) return { text: 'Overdue', tone: 'risk' };
  return invoice.paidAmount > 0 ? { text: 'Part paid', tone: 'accent' } : { text: 'Not due yet', tone: 'quiet' };
};
