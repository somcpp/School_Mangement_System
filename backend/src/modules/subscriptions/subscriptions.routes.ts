/**
 * @file subscriptions.routes.ts
 * @description Public and Admin subscription plans and pricing routes for the Landing Page.
 */

import { Router, Request, Response } from 'express';
import { PLANS } from './plans.js';
import { ApiResponse } from '../../utils/apiResponse.js';

const router = Router();

const describe = (id: 'BASIC' | 'PRO' | 'ENTERPRISE', name: string, description: string) => ({
  id,
  name,
  description,
  popular: id === 'PRO',
  monthlyPrice: PLANS[id].monthly,
  annualPrice: PLANS[id].annual,
  maxStudents: PLANS[id].maxStudents,
  // Plans differ only in size
  features: [`Up to ${PLANS[id].maxStudents.toLocaleString('en-IN')} students`, 'Every feature'],
});

export const SUBSCRIPTION_PLANS = [
  describe('BASIC', 'Basic', 'For a small school.'),
  describe('PRO', 'Professional', 'For a school from Class 1 to 12.'),
  describe('ENTERPRISE', 'Enterprise', 'For a large school.'),
];

// Public endpoint for SaaS Landing Page pricing table
router.get('/plans', (req: Request, res: Response) => {
  return ApiResponse.success(res, SUBSCRIPTION_PLANS, 'Subscription plans fetched');
});

export const subscriptionRoutes = router;
