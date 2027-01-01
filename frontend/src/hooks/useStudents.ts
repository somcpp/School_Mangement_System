/**
 * @file useStudents.ts
 * @description TanStack Query hooks for Students listing, details, and admissions.
 */

import { keepPreviousData, useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { studentService } from '../services';
import type { AdmitStudentInput, StudentListParams } from '../types';

export const STUDENT_KEYS = {
  all: ['students'] as const,
  lists: () => [...STUDENT_KEYS.all, 'list'] as const,
  list: (params?: StudentListParams) => [...STUDENT_KEYS.lists(), params] as const,
  summary: () => [...STUDENT_KEYS.all, 'summary'] as const,
  details: () => [...STUDENT_KEYS.all, 'detail'] as const,
  detail: (id: string) => [...STUDENT_KEYS.details(), id] as const,
};

export const useStudents = (
  params?: StudentListParams,
  enabled = true
) => {
  return useQuery({
    queryKey: STUDENT_KEYS.list(params),
    queryFn: () => studentService.getStudents(params),
    enabled,
    staleTime: 1000 * 60 * 5, // 5 minutes fresh
  });
};

/** One page from the server. The page before stays in view while the next one loads. */
export const useStudentPage = (params: StudentListParams) =>
  useQuery({
    queryKey: [...STUDENT_KEYS.lists(), 'page', params],
    queryFn: () => studentService.getPage(params),
    placeholderData: keepPreviousData,
    staleTime: 1000 * 60,
  });

/** Totals by class and who has low attendance. */
export const useStudentsSummary = () =>
  useQuery({ queryKey: STUDENT_KEYS.summary(), queryFn: studentService.getSummary, staleTime: 1000 * 60 });

export const useStudentDetail = (studentId: string) => {
  return useQuery({
    queryKey: STUDENT_KEYS.detail(studentId),
    queryFn: () => studentService.getStudentById(studentId),
    enabled: !!studentId,
  });
};

export const useAdmitStudent = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: AdmitStudentInput) => studentService.admitStudent(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: STUDENT_KEYS.all });
    },
  });
};
