/**
 * @file notification.service.ts
 * @description API calls for a person's notifications, and for sending new ones.
 */
import { api } from '../lib/api';
import type { CreateNotificationPayload, NotificationListResponse } from '../types/notification.types';

export const notificationService = {
  getNotifications: async (params?: {
    unreadOnly?: boolean;
    type?: string;
    page?: number;
    limit?: number;
  }): Promise<NotificationListResponse> => {
    const res = await api.get('/notifications', {
      params: {
        unreadOnly: params?.unreadOnly ? 'true' : undefined,
        type: params?.type !== 'ALL' ? params?.type : undefined,
        page: params?.page || 1,
        limit: params?.limit || 20,
      },
    });
    return res.data.data;
  },

  markAsRead: async (id: string): Promise<void> => {
    await api.patch(`/notifications/${id}/read`);
  },

  markAllAsRead: async (): Promise<void> => {
    await api.post('/notifications/read-all');
  },

  deleteNotification: async (id: string): Promise<void> => {
    await api.delete(`/notifications/${id}`);
  },

  /** Returns how many people it was sent to. */
  createNotification: async (payload: CreateNotificationPayload): Promise<number> => {
    const res = await api.post('/notifications', payload);
    return res.data.data.count;
  },
};
