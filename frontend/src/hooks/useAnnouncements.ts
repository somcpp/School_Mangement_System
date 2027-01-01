/**
 * @file useAnnouncements.ts
 * @description Reading, writing, changing and deleting notices.
 */

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { announcementService } from '../services';
import type { UpdateAnnouncementInput } from '../types';

export const ANNOUNCEMENT_KEYS = {
  all: ['announcements'] as const,
};

export const useAnnouncements = () =>
  useQuery({
    queryKey: ANNOUNCEMENT_KEYS.all,
    queryFn: announcementService.getAnnouncements,
    staleTime: 1000 * 60 * 3,
  });

const useRefresh = () => {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: ANNOUNCEMENT_KEYS.all });
};

export const useCreateAnnouncement = () =>
  useMutation({ mutationFn: announcementService.createAnnouncement, onSuccess: useRefresh() });

export const useUpdateAnnouncement = () =>
  useMutation({
    mutationFn: ({ id, data }: { id: string; data: UpdateAnnouncementInput }) => announcementService.updateAnnouncement(id, data),
    onSuccess: useRefresh(),
  });

export const useDeleteAnnouncement = () =>
  useMutation({ mutationFn: announcementService.deleteAnnouncement, onSuccess: useRefresh() });
