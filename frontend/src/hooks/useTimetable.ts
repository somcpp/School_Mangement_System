/**
 * @file useTimetable.ts
 * @description TanStack Query hooks for weekly class / teacher timetables.
 */

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { timetableService } from '../services';
import type { CreateTimetableEntryDto, TimetableFilters } from '../services';

export const TIMETABLE_KEYS = {
  all: ['timetable'] as const,
  list: (filters: TimetableFilters) => [...TIMETABLE_KEYS.all, 'list', filters] as const,
};

/**
 * Weekly timetable for a section or teacher. Disabled until a filter is known so
 * we never fetch the whole school's schedule by accident.
 */
export const useTimetable = (filters: TimetableFilters, enabled = true) => {
  const hasFilter = Boolean(filters.sectionId || filters.teacherId);
  return useQuery({
    queryKey: TIMETABLE_KEYS.list(filters),
    queryFn: () => timetableService.getTimetable(filters),
    enabled: enabled && hasFilter,
    staleTime: 1000 * 60 * 5,
  });
};

export const useCreateTimetableEntry = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: CreateTimetableEntryDto) => timetableService.createEntry(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: TIMETABLE_KEYS.all });
    },
  });
};

export const useDeleteTimetableEntry = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => timetableService.deleteEntry(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: TIMETABLE_KEYS.all }),
  });
};
