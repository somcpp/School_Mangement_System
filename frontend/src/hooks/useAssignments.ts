/**
 * @file useAssignments.ts
 * @description Homework: the list, one piece with the work handed in, setting it and marking it.
 */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { assignmentService } from '../services';
import type { AssignmentFilters, CreateAssignmentPayload, GradeSubmissionPayload } from '../types';
import { DASHBOARD_KEYS } from './useDashboard';
import { STUDENT_SUBJECT_KEYS } from './useStudentSubjects';

export const ASSIGNMENT_KEYS = {
  all: ['assignments'] as const,
  list: (filters?: AssignmentFilters) => [...ASSIGNMENT_KEYS.all, 'list', filters ?? {}] as const,
  detail: (id: string) => [...ASSIGNMENT_KEYS.all, 'detail', id] as const,
};

export const useAssignments = (filters?: AssignmentFilters, enabled = true) =>
  useQuery({
    queryKey: ASSIGNMENT_KEYS.list(filters),
    queryFn: () => assignmentService.getAssignments(filters),
    enabled,
    staleTime: 1000 * 60 * 2,
  });

export const useAssignment = (id?: string) =>
  useQuery({
    queryKey: ASSIGNMENT_KEYS.detail(id ?? ''),
    queryFn: () => assignmentService.getAssignmentById(id!),
    enabled: Boolean(id),
    staleTime: 1000 * 30,
  });

const useRefresh = () => {
  const queryClient = useQueryClient();
  return () =>
    Promise.all(
      [ASSIGNMENT_KEYS.all, STUDENT_SUBJECT_KEYS.assignments(), DASHBOARD_KEYS.teacher()].map((queryKey) =>
        queryClient.invalidateQueries({ queryKey })
      )
    );
};

export const useCreateAssignment = () => {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: (payload: CreateAssignmentPayload) => assignmentService.createAssignment(payload),
    onSuccess: refresh,
  });
};

export const useGradeSubmission = () => {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: ({ submissionId, payload }: { submissionId: string; payload: GradeSubmissionPayload }) =>
      assignmentService.gradeSubmission(submissionId, payload),
    onSuccess: refresh,
  });
};
