/**
 * @file usePlatform.ts
 * @description The platform admin's schools and plans.
 */

import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { schoolService, subscriptionService } from '../services';
import type { SchoolQuery, UpdateSchoolDto } from '../services';

export const PLATFORM_KEYS = {
  all: ['platform'] as const,
  overview: () => [...PLATFORM_KEYS.all, 'overview'] as const,
  schools: (query: SchoolQuery = {}) => [...PLATFORM_KEYS.all, 'schools', query] as const,
  school: (id: string) => [...PLATFORM_KEYS.all, 'school', id] as const,
  plans: () => ['plans'] as const,
};

const fresh = { staleTime: 1000 * 60 * 2 };

export const usePlatformOverview = () =>
  useQuery({ queryKey: PLATFORM_KEYS.overview(), queryFn: schoolService.getOverview, ...fresh });

/** One page of schools, searched and filtered by the server. */
export const useSchoolList = (query: SchoolQuery) =>
  useQuery({
    queryKey: PLATFORM_KEYS.schools(query),
    queryFn: () => schoolService.listSchools(query),
    placeholderData: keepPreviousData,
    ...fresh,
  });

/** Up to 100 schools, for a choice list. */
export const useSchools = (enabled = true) =>
  useQuery({
    queryKey: PLATFORM_KEYS.schools({ pageSize: 100 }),
    queryFn: () => schoolService.listSchools({ pageSize: 100 }),
    enabled,
    ...fresh,
  });

export const useSchool = (id: string) =>
  useQuery({ queryKey: PLATFORM_KEYS.school(id), queryFn: () => schoolService.getSchool(id), ...fresh });

export const useSubscriptionPlans = () =>
  useQuery({
    queryKey: PLATFORM_KEYS.plans(),
    queryFn: subscriptionService.getPlans,
    staleTime: 1000 * 60 * 30,
  });

const useRefresh = () => {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: PLATFORM_KEYS.all });
};

export const useCreateSchool = () => useMutation({ mutationFn: schoolService.createSchool, onSuccess: useRefresh() });

export const useUpdateSchool = () =>
  useMutation({
    mutationFn: ({ id, data }: { id: string; data: UpdateSchoolDto }) => schoolService.updateSchool(id, data),
    onSuccess: useRefresh(),
  });
