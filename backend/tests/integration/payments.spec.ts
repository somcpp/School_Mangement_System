import crypto from 'crypto';
import request from 'supertest';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

const orders = vi.hoisted(() => ({ fetch: vi.fn(), create: vi.fn() }));
// Real signature checks, but nothing ever reaches Razorpay
vi.mock('../../src/config/razorpay.js', async (original) => ({
  ...(await original<typeof import('../../src/config/razorpay.js')>()),
  razorpayInstance: { orders },
}));

import { prisma } from '../../src/db/prisma.js';
import { schoolYearStart } from '../../src/utils/dates.js';
import { PLANS } from '../../src/modules/subscriptions/plans.js';
import { app, as, createInvoice, createSchool, type TestSchool } from './fixtures.js';

const sign = (secret: string, body: string) => crypto.createHmac('sha256', secret).update(body).digest('hex');
const newId = (kind: string) => `${kind}_${crypto.randomUUID()}`;

let school: TestSchool;
let other: TestSchool;
beforeAll(async () => {
  [school, other] = await Promise.all([createSchool(), createSchool()]);
});

const readInvoice = async (id: string) => {
  const { paidAmount, balanceAmount, status, payments } = await prisma.feeInvoice.findUniqueOrThrow({
    where: { id },
    include: { payments: true },
  });
  return { paid: Number(paidAmount), balance: Number(balanceAmount), status, payments };
};

describe('payments at the office', () => {
  const collect = (by: TestSchool['admin'], feeInvoiceId: string, amount: number) =>
    by.api.post('/finance/payments/collect').send({ feeInvoiceId, amount, paymentMethod: 'CASH' });

  it('keeps both of two payments made at the same moment', async () => {
    const invoice = await createInvoice(school, school.asha.id);
    const results = await Promise.all([collect(school.admin, invoice.id, 300), collect(school.admin, invoice.id, 450)]);
    expect(results.map((r) => r.status)).toEqual([200, 200]);
    expect(await readInvoice(invoice.id)).toMatchObject({ paid: 750, balance: 250, status: 'PARTIAL' });
  });

  it('never takes more than is due, even with two payments at once', async () => {
    const invoice = await createInvoice(school, school.asha.id);
    const results = await Promise.all([collect(school.admin, invoice.id, 1000), collect(school.admin, invoice.id, 1000)]);
    expect(results.map((r) => r.status).sort()).toEqual([200, 400]);
    expect(await readInvoice(invoice.id)).toMatchObject({ paid: 1000, balance: 0, status: 'PAID' });
  });

  it('adds paise exactly', async () => {
    const invoice = await createInvoice(school, school.asha.id, 0.3);
    await collect(school.admin, invoice.id, 0.1);
    await collect(school.admin, invoice.id, 0.2);
    expect(await readInvoice(invoice.id)).toMatchObject({ paid: 0.3, balance: 0, status: 'PAID' });
  });

  it('gives each school its own receipt numbers, without gaps or repeats', async () => {
    const fresh = await createSchool();
    const invoice = await createInvoice(fresh, fresh.asha.id);
    await Promise.all(Array.from({ length: 5 }, () => collect(fresh.admin, invoice.id, 10)));
    const { payments } = await readInvoice(invoice.id);
    expect(payments.map((p) => p.receiptNumber).sort()).toEqual(
      [1, 2, 3, 4, 5].map((n) => `REC-${schoolYearStart()}-0000${n}`),
    );
  });

  it("is refused for another school's bill, and for anyone but an admin", async () => {
    const invoice = await createInvoice(school, school.asha.id);
    expect((await collect(other.admin, invoice.id, 100)).status).toBe(404);
    for (const person of [school.teacher, school.asha, school.ashaParent]) {
      expect((await collect(person, invoice.id, 100)).status).toBe(403);
    }
    expect((await readInvoice(invoice.id)).paid).toBe(0);
  });
});

describe('payments online', () => {
  const pay = (invoiceId: string, rupees: number, schoolId = school.schoolId) => {
    const orderId = newId('order');
    const paymentId = newId('pay');
    const order = { id: orderId, amount: rupees * 100, notes: { schoolId, invoiceId } };
    orders.fetch.mockResolvedValue(order);

    const fromBrowser = (by = school.ashaParent, signature = sign('test_key_secret', `${orderId}|${paymentId}`)) =>
      by.api.post('/finance/payments/verify').send({
        feeInvoiceId: invoiceId,
        razorpayOrderId: orderId,
        razorpayPaymentId: paymentId,
        razorpaySignature: signature,
      });
    const body = JSON.stringify({
      event: 'order.paid',
      payload: { order: { entity: order }, payment: { entity: { id: paymentId, amount: order.amount } } },
    });
    const fromRazorpay = (signature = sign('test_webhook_secret', body)) =>
      request(app)
        .post('/api/v1/webhooks/razorpay')
        .set('Content-Type', 'application/json')
        .set('X-Razorpay-Signature', signature)
        .send(body);
    return { fromBrowser, fromRazorpay };
  };
  beforeEach(() => vi.clearAllMocks());

  it('records one payment when the browser and Razorpay both report it, twice each', async () => {
    const invoice = await createInvoice(school, school.asha.id);
    const payment = pay(invoice.id, 400);
    const results = await Promise.all([
      payment.fromBrowser(),
      payment.fromRazorpay(),
      payment.fromRazorpay(),
      payment.fromBrowser(),
    ]);
    for (const result of results) expect(result.status).toBeLessThan(300);
    const saved = await readInvoice(invoice.id);
    expect(saved.payments).toHaveLength(1);
    expect(saved).toMatchObject({ paid: 400, balance: 600 });
  });

  it('is for parents: a student is refused', async () => {
    const invoice = await createInvoice(school, school.asha.id);
    expect((await pay(invoice.id, 400).fromBrowser(school.asha)).status).toBe(403);
    expect((await school.asha.api.post('/finance/payments/create-order').send({ feeInvoiceId: invoice.id, amount: 400 })).status).toBe(403);
    expect((await readInvoice(invoice.id)).paid).toBe(0);
  });

  it('records the payment when the browser never comes back', async () => {
    const invoice = await createInvoice(school, school.asha.id);
    expect((await pay(invoice.id, 1000).fromRazorpay()).status).toBe(200);
    expect(await readInvoice(invoice.id)).toMatchObject({ paid: 1000, balance: 0, status: 'PAID' });
  });

  it('keeps money paid twice, and marks the extra for refund', async () => {
    const invoice = await createInvoice(school, school.asha.id);
    await pay(invoice.id, 1000).fromRazorpay();
    await pay(invoice.id, 1000).fromRazorpay();
    const saved = await readInvoice(invoice.id);
    expect(saved).toMatchObject({ paid: 2000, balance: 0, status: 'PAID' });
    expect(saved.payments.filter((p) => p.remarks?.startsWith('Refund ₹1000'))).toHaveLength(1);
  });

  it('refuses unsigned reports and payments for another bill, school or family', async () => {
    const invoice = await createInvoice(school, school.asha.id);
    const payment = pay(invoice.id, 1000);
    expect((await payment.fromRazorpay('wrong')).status).toBe(400);
    expect((await payment.fromBrowser(school.ashaParent, 'wrong')).status).toBe(400);
    expect((await payment.fromBrowser(school.raviParent)).status).toBe(404);
    expect((await payment.fromBrowser(other.ashaParent)).status).toBe(400);
    orders.fetch.mockResolvedValue({ amount: 100000, notes: { schoolId: school.schoolId, invoiceId: 'another' } });
    expect((await payment.fromBrowser()).status).toBe(400);
    expect((await readInvoice(invoice.id)).payments).toHaveLength(0);
  });
});

describe('fee bills', () => {
  it('can be created for many students at once, by two schools, without clashing', async () => {
    const generate = async (target: TestSchool) => {
      const structure = await target.admin.api.post('/finance/structures').send({
        academicYearId: target.yearId,
        classId: target.six.id,
        name: 'Term fee',
        items: [{ name: 'Tuition', amount: 1200.5 }],
      });
      return target.admin.api.post('/finance/invoices/generate').send({
        academicYearId: target.yearId,
        feeStructureId: structure.body.data.id,
        classId: target.six.id,
        dueDate: '2027-02-01',
      });
    };
    const results = await Promise.all([generate(school), generate(other)]);
    expect(results.map((r) => r.status)).toEqual([200, 200]);
    const numbers = await prisma.feeInvoice.findMany({
      where: { schoolId: { in: [school.schoolId, other.schoolId] }, invoiceNumber: { startsWith: 'INV-' } },
      select: { schoolId: true, invoiceNumber: true },
    });
    expect(new Set(numbers.map((n) => n.invoiceNumber))).toEqual(new Set([`INV-${schoolYearStart()}-00001`]));
    expect(new Set(numbers.map((n) => n.schoolId)).size).toBe(2);
  });
});

describe('signing up for a plan', () => {
  const school = (extra: object) => ({
    schoolName: 'New School',
    schoolCode: crypto.randomUUID().slice(0, 18),
    schoolEmail: 'office@example.test',
    adminName: 'New Admin',
    adminEmail: `${crypto.randomUUID()}@example.test`,
    adminPassword: 'Correct@Horse1',
    billingCycle: 'MONTHLY',
    ...extra,
  });
  const register = (body: object) => as().post('/auth/register-school').send(body);
  const paidFor = (plan: 'BASIC' | 'PRO') => {
    const razorpayOrderId = newId('order');
    const razorpayPaymentId = newId('pay');
    orders.fetch.mockResolvedValue({
      id: razorpayOrderId,
      amount: PLANS[plan].monthly * 100,
      notes: { plan, billingCycle: 'MONTHLY', purpose: 'SUBSCRIPTION' },
    });
    return {
      razorpayOrderId,
      razorpayPaymentId,
      razorpaySignature: sign('test_key_secret', `${razorpayOrderId}|${razorpayPaymentId}`),
    };
  };
  const findPlan = (code: string) =>
    prisma.schoolSubscription.findFirstOrThrow({ where: { school: { code: { equals: code, mode: 'insensitive' } } } });

  it('without a payment gives a trial, never an active plan', async () => {
    const body = school({ plan: 'PRO' });
    expect((await register(body)).status).toBe(201);
    expect(await findPlan(body.schoolCode)).toMatchObject({ status: 'TRIALING' });
  });

  it('refuses a payment made for a cheaper plan', async () => {
    const res = await register(school({ plan: 'PRO', ...paidFor('BASIC') }));
    expect(res.status).toBe(400);
  });

  it('accepts each payment once', async () => {
    const payment = paidFor('PRO');
    const body = school({ plan: 'PRO', ...payment });
    expect((await register(body)).status).toBe(201);
    expect(await findPlan(body.schoolCode)).toMatchObject({ status: 'ACTIVE', plan: 'PRO' });
    expect((await register(school({ plan: 'PRO', ...payment }))).status).toBe(409);
  });
});
