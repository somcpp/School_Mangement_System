/**
 * @file finance.types.ts
 * @description Fees as the API returns them. Dates are ISO text.
 */

export type InvoiceState = 'PAID' | 'OPEN' | 'OVERDUE';
export type PaymentMethod = 'CASH' | 'CARD' | 'UPI' | 'BANK_TRANSFER' | 'CHEQUE' | 'ONLINE';

export interface FeeTotals {
  billed: number;
  collected: number;
  /** Left to pay, but its date has not passed. */
  notDue: number;
  overdue: number;
  overdueInvoices: number;
  /** Collected, as a share of billed. */
  percent: number;
}

export interface FeeOverview extends FeeTotals {
  invoices: number;
  overdueStudents: number;
  byClass: (FeeTotals & { classId: string; name: string })[];
}

export interface FeeReceipt {
  id: string;
  receiptNumber: string;
  amount: number;
  paymentMethod: PaymentMethod;
  paidAt: string;
}

export interface FeeInvoice {
  id: string;
  invoiceNumber: string;
  studentId: string;
  studentName: string;
  admissionNo: string;
  class: string | null;
  section: string | null;
  feeType: string;
  totalAmount: number;
  paidAmount: number;
  balanceAmount: number;
  dueDate: string;
  status: 'PAID' | 'PARTIAL' | 'PENDING' | 'OVERDUE' | 'VOID';
  overdue: boolean;
  createdAt: string;
  items: { name: string; amount: number }[];
  receipts: FeeReceipt[];
}

export interface InvoiceQuery {
  page?: number;
  pageSize?: number;
  state?: InvoiceState;
  search?: string;
  studentId?: string;
  academicYearId?: string;
}

/** Amounts are text here: the API sends the exact decimal. */
export interface FeePlan {
  id: string;
  name: string;
  totalAmount: string;
  dueDate: string | null;
  academicYearId: string;
  class: { id: string; name: string };
  items: { id: string; name: string; amount: string }[];
  _count: { invoices: number };
}

export interface CollectPaymentInput {
  feeInvoiceId: string;
  amount: number;
  paymentMethod: PaymentMethod;
  transactionRef?: string;
  remarks?: string;
}

export interface CreateFeePlanInput {
  academicYearId: string;
  classId: string;
  name: string;
  dueDate: string;
  items: { name: string; amount: number }[];
}

export interface GenerateInvoicesInput {
  academicYearId: string;
  feeStructureId: string;
  classId: string;
  dueDate: string;
}
