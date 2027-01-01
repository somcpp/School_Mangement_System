/**
 * @file plans.ts
 * @description The only price list, in rupees. Sign-up, orders, the platform admin and the public
 * page all read it.
 */
import { SubscriptionPlan } from '@prisma/client';

export type BillingCycle = 'MONTHLY' | 'ANNUALLY';

export const TRIAL_DAYS = 14;

export const PLANS: Record<SubscriptionPlan, { monthly: number; annual: number; maxStudents: number }> = {
  FREE: { monthly: 0, annual: 0, maxStudents: 100 },
  BASIC: { monthly: 2499, annual: 24990, maxStudents: 500 },
  PRO: { monthly: 7999, annual: 79990, maxStudents: 2500 },
  ENTERPRISE: { monthly: 24999, annual: 249990, maxStudents: 10000 },
};

export const planPrice = (plan: SubscriptionPlan, cycle: BillingCycle) =>
  cycle === 'ANNUALLY' ? PLANS[plan].annual : PLANS[plan].monthly;

export const cycleDays = (cycle: BillingCycle) => (cycle === 'ANNUALLY' ? 365 : 30);
