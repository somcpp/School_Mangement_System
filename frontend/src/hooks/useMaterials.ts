/** Study notes, newest first. The API already limits them to what the signed-in person may read. */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { materialService } from '../services';
import type { NoteFilters } from '../types';

const NOTES = ['notes'] as const;

export const useNotes = (filters: NoteFilters = {}, enabled = true) =>
  useQuery({
    queryKey: [...NOTES, filters],
    queryFn: () => materialService.list(filters),
    enabled,
    staleTime: 1000 * 60 * 2,
  });

export const useShareNote = () => {
  const queryClient = useQueryClient();
  return useMutation({ mutationFn: materialService.share, onSuccess: () => queryClient.invalidateQueries({ queryKey: NOTES }) });
};

export const useRemoveNote = () => {
  const queryClient = useQueryClient();
  return useMutation({ mutationFn: materialService.remove, onSuccess: () => queryClient.invalidateQueries({ queryKey: NOTES }) });
};
