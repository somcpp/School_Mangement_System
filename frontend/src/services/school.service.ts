/**
 * @file school.service.ts
 * @description API calls for the platform admin: every school, its plan and its limits.
 */

import { api } from '../lib/api';

export type PlanId = 'FREE' | 'BASIC' | 'PRO' | 'ENTERPRISE';
export type SchoolState = 'TRIAL' | 'ACTIVE' | 'SUSPENDED' | 'EXPIRED';

export interface SchoolTenant {
  id: string;
  name: string;
  code: string;
  email: string;
  phone: string | null;
  status: SchoolState;
  maxStudents: number;
  studentCount: number;
  teacherCount: number;
  classCount: number;
  currentPlan: PlanId | null;
  planEndsAt: string | null;
  createdAt: string;
}

export interface SchoolDetails extends Pick<SchoolTenant, 'id' | 'name' | 'code' | 'email' | 'phone' | 'status' | 'maxStudents' | 'createdAt'> {
  address: string | null;
  _count: { students: number; teachers: number; classes: number; sections: number; users: number };
  subscriptions: { id: string; plan: PlanId; status: string; amount: string; billingCycle: string; startDate: string; endDate: string }[];
  users: { id: string; name: string; email: string; lastLoginAt: string | null }[];
}

export type SchoolConcern = { schoolId: string; name: string } & (
  | { kind: 'PLAN_ENDED' | 'PLAN_ENDING'; date: string }
  | { kind: 'SUSPENDED' }
  | { kind: 'NEAR_LIMIT'; placesLeft: number }
);

export interface PlatformOverview {
  stats: { schools: number; active: number; trial: number; suspended: number; students: number; teachers: number };
  /** The first 20, the most pressing first. */
  attention: SchoolConcern[];
  attentionCount: number;
  plans: { plan: PlanId; count: number }[];
  newest: Pick<SchoolTenant, 'id' | 'name' | 'code' | 'createdAt'>[];
}

export interface SchoolQuery {
  search?: string;
  status?: SchoolState;
  page?: number;
  pageSize?: number;
}

export interface CreateSchoolDto {
  name: string;
  code: string;
  email: string;
  phone?: string;
  address?: string;
  maxStudents: number;
  plan: PlanId;
  adminName: string;
  adminEmail: string;
  adminPassword: string;
}

export interface UpdateSchoolDto {
  status?: SchoolState;
  maxStudents?: number;
}

export const schoolService = {
  getOverview: async (): Promise<PlatformOverview> => (await api.get('/admin/dashboard')).data.data,

  listSchools: async (params?: SchoolQuery): Promise<{ schools: SchoolTenant[]; total: number }> => {
    const { data } = await api.get('/schools', { params });
    return { schools: data.data, total: data.meta?.total ?? data.data.length };
  },

  getSchool: async (id: string): Promise<SchoolDetails> => (await api.get(`/schools/${id}`)).data.data,

  createSchool: async (data: CreateSchoolDto): Promise<void> => {
    await api.post('/schools', data);
  },

  updateSchool: async (id: string, data: UpdateSchoolDto): Promise<void> => {
    await api.patch(`/schools/${id}`, data);
  },
};
