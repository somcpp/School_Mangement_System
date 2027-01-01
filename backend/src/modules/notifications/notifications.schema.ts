/**
 * @file notifications.schema.ts
 * @description Zod validation schemas for Notification domain actions.
 */

import { z } from 'zod';

export const createNotificationSchema = z.object({
  body: z.object({
    title: z.string().min(2, 'Title must be at least 2 characters').max(150, 'Title cannot exceed 150 characters'),
    message: z.string().min(3, 'Message must be at least 3 characters').max(1000, 'Message cannot exceed 1000 characters'),
    type: z.enum(['INFO', 'WARNING', 'SUCCESS', 'ALERT', 'ACADEMIC', 'FEE', 'ATTENDANCE', 'ANNOUNCEMENT']).default('INFO'),
    // A page inside the app, such as /exams
    link: z.string().regex(/^\/(?![\/\\])/, 'Link must be a page in the app').max(300).optional().nullable(),
    targetUserId: z.string().uuid().optional().nullable(),
    targetAudience: z.enum(['ALL', 'TEACHERS', 'STUDENTS', 'PARENTS']).optional().nullable(),
  }).refine((body) => Boolean(body.targetUserId) !== Boolean(body.targetAudience), {
    message: 'Choose one person or one group',
    path: ['targetAudience'],
  }),
});

export const notificationQuerySchema = z.object({
  query: z.object({
    unreadOnly: z.enum(['true', 'false']).optional(),
    type: z.string().optional(),
    page: z.string().regex(/^\d+$/).optional(),
    limit: z.string().regex(/^\d+$/).optional(),
  }).optional(),
});

export type CreateNotificationInput = z.infer<typeof createNotificationSchema>['body'];
export type NotificationQueryInput = z.infer<typeof notificationQuerySchema>['query'];
