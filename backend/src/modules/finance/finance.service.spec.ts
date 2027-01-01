import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Prisma, UserRole } from '@prisma/client';

const { ordersFetch, ordersCreate, verifySignature } = vi.hoisted(() => ({
  ordersFetch: vi.fn(),
  ordersCreate: vi.fn(),
  verifySignature: vi.fn(),
}));

vi.mock('../../config/razorpay.js', () => ({
  razorpayInstance: { orders: { fetch: ordersFetch, create: ordersCreate } },
  verifyRazorpaySignature: verifySignature,
}));

vi.mock('../../config/env.js', () => ({ env: { RAZORPAY_KEY_ID: 'rzp_test_key' } }));

vi.mock('../../db/prisma.js', () => ({
  prisma: {
    student: { findFirst: vi.fn(), findMany: vi.fn() },
    feeInvoice: { findFirst: vi.fn(), findMany: vi.fn(), count: vi.fn(), groupBy: vi.fn() },
    feeStructure: { findMany: vi.fn() },
    feePayment: { findFirst: vi.fn(), count: vi.fn() },
    $transaction: vi.fn(),
  },
}));

import { prisma } from '../../db/prisma.js';
import { FinanceService } from './finance.service.js';
import { PaymentsService } from './payments.service.js';

const db = vi.mocked(prisma);
const student = { userId: 'student-user', role: UserRole.STUDENT };
const admin = { userId: 'admin-user', role: UserRole.SCHOOL_ADMIN };
const verifyInput = {
  feeInvoiceId: 'inv-1',
  razorpayOrderId: 'order_1',
  razorpayPaymentId: 'pay_1',
  razorpaySignature: 'sig',
};

describe('FinanceService.listInvoices scoping', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    db.feeInvoice.count.mockResolvedValue(0 as never);
    db.feeInvoice.findMany.mockResolvedValue([] as never);
  });

  it("restricts a student to their own invoices", async () => {
    db.student.findMany.mockResolvedValue([{ id: 'stu-1' }] as never);
    await FinanceService.listInvoices('school-1', { skip: 0, take: 20 } as never, {}, student);
    expect(db.feeInvoice.findMany.mock.calls[0][0]!.where).toMatchObject({
      schoolId: 'school-1',
      studentId: { in: ['stu-1'] },
    });
  });

  it("returns nothing when a student asks for someone else's invoices", async () => {
    db.student.findMany.mockResolvedValue([{ id: 'stu-1' }] as never);
    const res = await FinanceService.listInvoices('school-1', { skip: 0, take: 20 } as never, { studentId: 'stu-2' }, student);
    expect(res).toEqual({ total: 0, invoices: [] });
    expect(db.feeInvoice.findMany).not.toHaveBeenCalled();
  });

  it('lets admins filter by any student', async () => {
    await FinanceService.listInvoices('school-1', { skip: 0, take: 20 } as never, { studentId: 'stu-2' }, admin);
    expect(db.feeInvoice.findMany.mock.calls[0][0]!.where).toMatchObject({ studentId: 'stu-2' });
  });
});

describe('PaymentsService.verifyOnlinePayment', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    verifySignature.mockReturnValue(true);
  });

  it('rejects an invalid signature before touching anything', async () => {
    verifySignature.mockReturnValue(false);
    await expect(
      PaymentsService.verifyOnlinePayment('school-1', verifyInput, 'u', admin)
    ).rejects.toMatchObject({ statusCode: 400 });
    expect(ordersFetch).not.toHaveBeenCalled();
  });

  it('rejects a payment whose order belongs to a different invoice', async () => {
    ordersFetch.mockResolvedValue({ amount: 100, notes: { invoiceId: 'other-invoice', schoolId: 'school-1' } });
    await expect(
      PaymentsService.verifyOnlinePayment('school-1', verifyInput, 'u', admin)
    ).rejects.toMatchObject({ statusCode: 400 });
  });

  it('rejects a payment already used for another bill', async () => {
    ordersFetch.mockResolvedValue({ amount: 1000000, notes: { invoiceId: 'inv-1', schoolId: 'school-1' } });
    db.feeInvoice.findFirst.mockResolvedValue({ studentId: 'stu-1' } as never);
    db.feePayment.findFirst.mockResolvedValue({ schoolId: 'school-1', feeInvoiceId: 'inv-2' } as never);
    await expect(
      PaymentsService.verifyOnlinePayment('school-1', verifyInput, 'u', admin)
    ).rejects.toMatchObject({ statusCode: 409 });
  });

  it("credits the order's amount, whatever the browser says", async () => {
    ordersFetch.mockResolvedValue({ amount: 100, notes: { invoiceId: 'inv-1', schoolId: 'school-1' } });
    db.feeInvoice.findFirst.mockResolvedValue({ studentId: 'stu-1' } as never);
    const record = vi.spyOn(PaymentsService, 'recordOnline').mockResolvedValue({} as never);

    await PaymentsService.verifyOnlinePayment('school-1', { ...verifyInput, amount: 10000 } as never, 'u', admin);

    const [, online] = record.mock.calls[0];
    expect(online).toMatchObject({ invoiceId: 'inv-1', paymentId: 'pay_1' });
    expect(Number(online.amount)).toBe(1);
    record.mockRestore();
  });

  it("stops a student from settling another student's invoice", async () => {
    ordersFetch.mockResolvedValue({ amount: 100, notes: { invoiceId: 'inv-1', schoolId: 'school-1' } });
    db.feeInvoice.findFirst.mockResolvedValue({ studentId: 'someone-else' } as never);
    db.student.findFirst.mockResolvedValue({ userId: 'another-user', parent: null } as never);
    await expect(
      PaymentsService.verifyOnlinePayment('school-1', verifyInput, 'u', student)
    ).rejects.toMatchObject({ statusCode: 404 });
  });
});

describe('FinanceService.listInvoices filters', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    db.feeInvoice.count.mockResolvedValue(0 as never);
    db.feeInvoice.findMany.mockResolvedValue([] as never);
  });

  it('finds a full name, one word at a time', async () => {
    await FinanceService.listInvoices('school-1', { skip: 0, take: 20 } as never, { search: ' Rahul  Sharma ' }, admin);
    const { AND } = db.feeInvoice.findMany.mock.calls[0][0]!.where as { AND: { OR: unknown[] }[] };
    expect(AND).toHaveLength(2);
    expect(AND[1].OR).toContainEqual({ student: { lastName: { contains: 'Sharma', mode: 'insensitive' } } });
  });

  it('treats money left after the due date as overdue, whatever the saved status says', async () => {
    await FinanceService.listInvoices('school-1', { skip: 0, take: 20 } as never, { state: 'OVERDUE' }, admin);
    const { AND } = db.feeInvoice.findMany.mock.calls[0][0]!.where as { AND: Record<string, unknown>[] };
    expect(AND[0]).toMatchObject({ balanceAmount: { gt: 0 }, dueDate: { lt: expect.any(Date) } });
  });
});

describe('FinanceService.getFeeOverview', () => {
  it('adds exact amounts for each class and never reads another school', async () => {
    vi.resetAllMocks();
    const d = (v: string) => new Prisma.Decimal(v);
    db.feeStructure.findMany.mockResolvedValue([
      { id: 'q1', class: { id: 'c10', name: 'Class 10', numericOrder: 10 } },
      { id: 'q2', class: { id: 'c10', name: 'Class 10', numericOrder: 10 } },
      { id: 'n1', class: { id: 'c9', name: 'Class 9', numericOrder: 9 } },
    ] as never);
    (db.feeInvoice.groupBy as unknown as ReturnType<typeof vi.fn>)
      .mockResolvedValueOnce([
        { feeStructureId: 'q1', _count: { _all: 2 }, _sum: { totalAmount: d('100.10'), paidAmount: d('50.10'), balanceAmount: d('50') } },
        { feeStructureId: 'q2', _count: { _all: 1 }, _sum: { totalAmount: d('0.20'), paidAmount: d('0.20'), balanceAmount: d('0') } },
        { feeStructureId: 'n1', _count: { _all: 1 }, _sum: { totalAmount: d('30'), paidAmount: d('0'), balanceAmount: d('30') } },
      ])
      .mockResolvedValueOnce([{ feeStructureId: 'q1', _count: { _all: 1 }, _sum: { balanceAmount: d('20') } }])
      .mockResolvedValueOnce([{ studentId: 's1' }]);

    const res = await FinanceService.getFeeOverview('school-1');
    expect(res).toMatchObject({ billed: 130.3, collected: 50.3, notDue: 60, overdue: 20, overdueStudents: 1, invoices: 4 });
    expect(res.byClass.map((c) => [c.name, c.collected, c.overdue])).toEqual([['Class 9', 0, 0], ['Class 10', 50.3, 20]]);
    for (const [args] of (db.feeInvoice.groupBy as unknown as ReturnType<typeof vi.fn>).mock.calls) {
      expect(args.where.schoolId).toBe('school-1');
    }
  });
});
