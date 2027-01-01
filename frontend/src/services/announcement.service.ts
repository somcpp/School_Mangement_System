/**
 * @file announcement.service.ts
 * @description API calls for notices.
 */

import { api } from '../lib/api';
import type { Announcement, CreateAnnouncementInput, UpdateAnnouncementInput } from '../types';

export const announcementService = {
  /** The newest notices the signed-in person should see. */
  getAnnouncements: async (): Promise<Announcement[]> => (await api.get('/announcements')).data.data,

  createAnnouncement: async (data: CreateAnnouncementInput): Promise<Announcement> =>
    (await api.post('/announcements', data)).data.data,

  updateAnnouncement: async (id: string, data: UpdateAnnouncementInput): Promise<void> => {
    await api.patch(`/announcements/${id}`, data);
  },

  deleteAnnouncement: async (id: string): Promise<void> => {
    await api.delete(`/announcements/${id}`);
  },
};
