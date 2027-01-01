import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { FeeInvoice } from '../../../types';
import { ParentFees, StudentFees } from './FamilyFees';

const invoice = (over: Partial<FeeInvoice>): FeeInvoice => ({
  id: 'i1', invoiceNumber: 'INV-1', studentId: 's1', studentName: 'Rahul Sharma', admissionNo: 'A1', class: 'Class 10', section: 'A',
  feeType: 'Quarter 1 fee', totalAmount: 1000, paidAmount: 1000, balanceAmount: 0, dueDate: '2026-04-15T00:00:00Z', status: 'PAID',
  overdue: false, createdAt: '2026-04-01T00:00:00Z', items: [{ name: 'Tuition', amount: 1000 }], receipts: [], ...over,
});
const state = { invoices: [] as FeeInvoice[], asked: '' };

vi.mock('../../../context/AuthContext', () => ({ useAuth: () => ({ user: { studentProfile: { id: 's1' } } }) }));
vi.mock('../../../hooks', () => ({
  usePayOnline: () => ({ mutate: vi.fn(), isPending: false }),
  useStudentInvoices: (id: string) => {
    state.asked = id;
    return { data: state.invoices };
  },
  useCollectPayment: () => ({ mutate: vi.fn() }),
  useSelectedChild: () => ({ childrenQuery: {}, children: [{ id: 's1', firstName: 'Rahul' }], selectedChildId: 's1', setSelectedChildId: vi.fn() }),
}));

describe('family fees', () => {
  const due = [invoice({}), invoice({ id: 'i2', feeType: 'Quarter 2 fee', paidAmount: 400, balanceAmount: 600, status: 'PARTIAL', overdue: true })];

  it('lets a parent pay exactly what is left on the oldest unpaid invoice', () => {
    state.invoices = due;
    render(<ParentFees />);
    expect(screen.getByRole('button', { name: 'Pay ₹600' })).toBeTruthy();
    expect(screen.getByText(/^Overdue, it was due/)).toBeTruthy();
  });

  it('shows a student their own fees with no way to pay', () => {
    state.invoices = due;
    render(<StudentFees />);
    expect(state.asked).toBe('s1');
    expect(screen.getByText('₹600')).toBeTruthy();
    expect(screen.queryByRole('button', { name: /^Pay/ })).toBeNull();
  });

  it('says so when everything is paid', () => {
    state.invoices = [invoice({})];
    render(<ParentFees />);
    expect(screen.getByText('All fees are paid')).toBeTruthy();
  });
});
