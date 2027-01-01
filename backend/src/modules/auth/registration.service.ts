/**
 * @file registration.service.ts
 * @description A school signing itself up from the public page, with or without paying.
 */
import crypto from 'crypto';
import { Prisma } from '@prisma/client';
import { env } from '../../config/env.js';
import { razorpayInstance, verifyRazorpaySignature } from '../../config/razorpay.js';
import { prisma } from '../../db/prisma.js';
import { AppError } from '../../utils/apiError.js';
import { currentSchoolYear } from '../../utils/dates.js';
import { toPaise } from '../../utils/money.js';
import { hashPassword } from '../../utils/password.js';
import { cycleDays, PLANS, planPrice, TRIAL_DAYS } from '../subscriptions/plans.js';
import type { CreateSubscriptionOrderInput, RegisterSchoolInput } from './auth.schema.js';
import { startSession } from './session.js';

const daysFromNow = (days: number) => new Date(Date.now() + days * 86_400_000);

export class RegistrationService {
  /** What the checkout needs to know. The key id is public by design. */
  static getPaymentConfig() {
    return {
      razorpayKeyId: env.RAZORPAY_KEY_ID || null,
      isConfigured: Boolean(razorpayInstance),
    };
  }

  static async createSubscriptionOrder(input: CreateSubscriptionOrderInput) {
    if (!razorpayInstance || !env.RAZORPAY_KEY_ID) {
      throw AppError.badRequest('Online payment is not set up on this server');
    }
    const order = await razorpayInstance.orders.create({
      amount: toPaise(planPrice(input.plan, input.billingCycle)),
      currency: 'INR',
      receipt: `sub_${crypto.randomBytes(6).toString('hex')}`,
      notes: { plan: input.plan, billingCycle: input.billingCycle },
    });
    return {
      orderId: order.id,
      amount: order.amount,
      currency: order.currency,
      keyId: env.RAZORPAY_KEY_ID,
      plan: input.plan,
      billingCycle: input.billingCycle,
    };
  }

  /**
   * Returns the payment id when the school really paid for this plan, or null for a trial.
   * The plan and price come from the order we created, so neither can be changed in the browser.
   */
  private static async verifyPlanPayment(input: RegisterSchoolInput): Promise<string | null> {
    const { razorpayOrderId: orderId, razorpayPaymentId: paymentId, razorpaySignature: signature } = input;
    if (!orderId && !paymentId && !signature) return null;
    if (!orderId || !paymentId || !signature || !razorpayInstance || !verifyRazorpaySignature(orderId, paymentId, signature)) {
      throw AppError.badRequest('The plan payment could not be verified');
    }

    const order = await razorpayInstance.orders.fetch(orderId);
    const notes = (order.notes ?? {}) as Record<string, string | number | undefined>;
    const expected = toPaise(planPrice(input.plan, input.billingCycle));
    if (notes.plan !== input.plan || notes.billingCycle !== input.billingCycle || Number(order.amount) !== expected || expected === 0) {
      throw AppError.badRequest('This payment was made for a different plan');
    }

    const used = await prisma.platformInvoice.findUnique({ where: { gatewayPaymentId: paymentId }, select: { id: true } });
    if (used) throw AppError.conflict('This payment has already been used');
    return paymentId;
  }

  static async registerSchool(input: RegisterSchoolInput, ipAddress?: string, userAgent?: string) {
    const code = input.schoolCode.toUpperCase();
    const adminEmail = input.adminEmail.toLowerCase();

    if (await prisma.school.findUnique({ where: { code }, select: { id: true } })) {
      throw AppError.conflict(`School code "${input.schoolCode}" is already in use`);
    }
    if (await prisma.user.findUnique({ where: { email: adminEmail }, select: { id: true } })) {
      throw AppError.conflict(`Admin email "${input.adminEmail}" is already registered`);
    }

    const paymentId = await RegistrationService.verifyPlanPayment(input);
    const isPaid = paymentId !== null;
    const isFree = input.plan === 'FREE';
    const passwordHash = await hashPassword(input.adminPassword);
    const amount = planPrice(input.plan, input.billingCycle);
    const endDate = daysFromNow(isPaid || isFree ? cycleDays(input.billingCycle) : TRIAL_DAYS);

    const result = await prisma
      .$transaction(async (tx) => {
        const school = await tx.school.create({
          data: {
            name: input.schoolName,
            code,
            email: input.schoolEmail.toLowerCase(),
            phone: input.schoolPhone || null,
            address: input.schoolAddress || null,
            status: isPaid || isFree ? 'ACTIVE' : 'TRIAL',
            maxStudents: PLANS[input.plan].maxStudents,
          },
        });

        const adminUser = await tx.user.create({
          data: {
            schoolId: school.id,
            name: input.adminName,
            email: adminEmail,
            passwordHash,
            role: 'SCHOOL_ADMIN',
            phone: input.schoolPhone || null,
          },
        });

        await tx.academicYear.create({ data: { schoolId: school.id, ...currentSchoolYear(), isCurrent: true } });

        await tx.schoolSubscription.create({
          data: {
            schoolId: school.id,
            plan: input.plan,
            status: isPaid || isFree ? 'ACTIVE' : 'TRIALING',
            amount,
            billingCycle: input.billingCycle,
            startDate: new Date(),
            endDate,
            nextBillingDate: endDate,
          },
        });

        if (paymentId) {
          await tx.platformInvoice.create({
            data: {
              schoolId: school.id,
              invoiceNumber: `SUB-${crypto.randomUUID().slice(0, 13).toUpperCase()}`,
              amount,
              status: 'PAID',
              dueDate: new Date(),
              paidAt: new Date(),
              paymentMethod: 'RAZORPAY',
              gatewayPaymentId: paymentId,
            },
          });
        }

        await tx.auditLog.create({
          data: {
            schoolId: school.id,
            userId: adminUser.id,
            action: 'SELF_SERVICE_SCHOOL_REGISTERED',
            entity: 'School',
            entityId: school.id,
            details: { plan: input.plan, schoolCode: code, schoolName: school.name, razorpayPaymentId: paymentId },
            ipAddress,
            userAgent,
          },
        });

        return { school, adminUser };
      })
      .catch((error: unknown) => {
        // Someone took the code, the email or this payment between the checks and the save.
        if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
          throw AppError.conflict('This school code, email or payment has just been used');
        }
        throw error;
      });

    const { school, adminUser } = result;
    return {
      school,
      user: {
        id: adminUser.id,
        email: adminUser.email,
        name: adminUser.name,
        role: adminUser.role,
        school: { id: school.id, name: school.name, code: school.code, status: school.status },
      },
      ...(await startSession(adminUser)),
    };
  }
}
