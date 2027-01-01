/**
 * @file subscription.service.ts
 * @description The price list, as the server has it.
 */

import { api } from '../lib/api';

export interface SubscriptionPlanItem {
  id: 'BASIC' | 'PRO' | 'ENTERPRISE';
  name: string;
  popular?: boolean;
  description: string;
  monthlyPrice: number;
  annualPrice: number;
  maxStudents: number;
  features: string[];
}

export const subscriptionService = {
  getPlans: async (): Promise<SubscriptionPlanItem[]> => (await api.get('/subscriptions/plans')).data.data,
};
