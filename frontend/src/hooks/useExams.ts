/**
 * @file useExams.ts
 * @description TanStack Query hooks for examinations, date sheets and report cards.
 */

import { useMutation, useQueries, useQuery, useQueryClient } from '@tanstack/react-query';
import { examService } from '../services';
import type { AddExamSubjectDto, CreateExamDto, SubmitMarksDto } from '../services';

export const EXAM_KEYS = {
  all: ['exams'] as const,
  list: () => [...EXAM_KEYS.all, 'list'] as const,
  detail: (id: string) => [...EXAM_KEYS.all, 'detail', id] as const,
  summary: (id: string) => [...EXAM_KEYS.all, 'summary', id] as const,
  classResults: (id: string, classId: string) => [...EXAM_KEYS.all, 'class', id, classId] as const,
  markSheet: (paperId: string) => [...EXAM_KEYS.all, 'marks', paperId] as const,
  student: (studentId: string) => [...EXAM_KEYS.all, 'student', studentId] as const,
  reportCard: (examId: string, studentId: string) => [...EXAM_KEYS.all, 'report-card', examId, studentId] as const,
};

export const useExams = () =>
  useQuery({
    queryKey: EXAM_KEYS.list(),
    queryFn: () => examService.listExams(),
    staleTime: 1000 * 60 * 5,
  });

export const useExamDetails = (examId?: string) =>
  useQuery({
    queryKey: EXAM_KEYS.detail(examId ?? ''),
    queryFn: () => examService.getExamDetails(examId!),
    enabled: Boolean(examId),
    staleTime: 1000 * 60 * 5,
  });

/** Date sheets for several exams at once (one request per exam, cached individually). */
export const useExamDetailsMany = (examIds: string[]) =>
  useQueries({
    queries: examIds.map((id) => ({
      queryKey: EXAM_KEYS.detail(id),
      queryFn: () => examService.getExamDetails(id),
      staleTime: 1000 * 60 * 5,
    })),
  });

export const useReportCard = (examId?: string, studentId?: string) =>
  useQuery({
    queryKey: EXAM_KEYS.reportCard(examId ?? '', studentId ?? ''),
    queryFn: () => examService.getStudentReportCard(examId!, studentId!),
    enabled: Boolean(examId && studentId),
    staleTime: 1000 * 60 * 5,
    retry: false, // 404 = marks not published yet; don't hammer the API
  });

export const useReportCards = (examIds: string[], studentId?: string) =>
  useQueries({
    queries: examIds.map((id) => ({
      queryKey: EXAM_KEYS.reportCard(id, studentId ?? ''),
      queryFn: () => examService.getStudentReportCard(id, studentId!),
      enabled: Boolean(studentId),
      staleTime: 1000 * 60 * 5,
      retry: false,
    })),
  });

/** Paper by paper and class by class. Staff only. */
export const useExamSummary = (examId?: string) =>
  useQuery({
    queryKey: EXAM_KEYS.summary(examId ?? ''),
    queryFn: () => examService.getSummary(examId!),
    enabled: Boolean(examId),
    staleTime: 1000 * 60,
  });

export const useClassResults = (examId?: string, classId?: string) =>
  useQuery({
    queryKey: EXAM_KEYS.classResults(examId ?? '', classId ?? ''),
    queryFn: () => examService.getClassResults(examId!, classId!),
    enabled: Boolean(examId && classId),
    staleTime: 1000 * 60,
  });

/** Always asked for again on opening, so marks another person entered are not missed. */
export const useMarkSheet = (paperId: string) =>
  useQuery({ queryKey: EXAM_KEYS.markSheet(paperId), queryFn: () => examService.getMarkSheet(paperId), staleTime: 0 });

/** Every result of one student and their next papers. */
export const useStudentResults = (studentId?: string) =>
  useQuery({
    queryKey: EXAM_KEYS.student(studentId ?? ''),
    queryFn: () => examService.getStudentResults(studentId!),
    enabled: Boolean(studentId),
    staleTime: 1000 * 60,
  });

export const useCreateExam = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: CreateExamDto) => examService.createExam(data),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: EXAM_KEYS.list() }),
  });
};

export const useAddExamSubject = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ examId, data }: { examId: string; data: AddExamSubjectDto }) =>
      examService.addExamSubject(examId, data),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: EXAM_KEYS.all }),
  });
};

/** Resolves after the saved marks have been read back, so the screen shows what the server holds. */
export const useSubmitMarks = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: SubmitMarksDto) => examService.submitMarks(data),
    onSuccess: async (_res, { examSubjectId }) => {
      await queryClient.invalidateQueries({ queryKey: EXAM_KEYS.markSheet(examSubjectId) });
      void queryClient.invalidateQueries({ queryKey: EXAM_KEYS.all });
    },
  });
};

export const usePublishResults = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ examId, published }: { examId: string; published: boolean }) =>
      examService.setPublished(examId, published),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: EXAM_KEYS.all }),
  });
};
