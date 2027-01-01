/**
 * @file notifications.service.ts
 * @description A person's own notifications, and sending new ones inside the school.
 */

import { prisma } from '../../db/prisma.js';
import type { Requester } from '../students/student-access.js';
import { taughtClassesFilter } from '../teachers/teacher-access.js';
import { AppError } from '../../utils/apiError.js';
import { CreateNotificationInput, NotificationQueryInput } from './notifications.schema.js';
import { UserRole } from '@prisma/client';

const AUDIENCES: Record<NonNullable<CreateNotificationInput['targetAudience']>, UserRole[]> = {
  ALL: [UserRole.SCHOOL_ADMIN, UserRole.TEACHER, UserRole.STUDENT, UserRole.PARENT],
  TEACHERS: [UserRole.TEACHER],
  STUDENTS: [UserRole.STUDENT],
  PARENTS: [UserRole.PARENT],
};

export class NotificationsService {
  /**
   * List notifications for the authenticated user with filters and pagination
   */
  static async listUserNotifications(
    userId: string,
    query?: NotificationQueryInput
  ) {
    const page = Math.max(1, parseInt(query?.page || '1', 10));
    const limit = Math.min(50, Math.max(1, parseInt(query?.limit || '20', 10)));
    const skip = (page - 1) * limit;

    const where: any = { userId };

    if (query?.unreadOnly === 'true') {
      where.isRead = false;
    }

    if (query?.type && query.type !== 'ALL') {
      where.type = query.type;
    }

    const [notifications, total, unreadCount] = await Promise.all([
      prisma.notification.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
      }),
      prisma.notification.count({ where }),
      prisma.notification.count({ where: { userId, isRead: false } }),
    ]);

    return {
      notifications,
      meta: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit) || 1,
        unreadCount,
      },
    };
  }

  /**
   * Get unread notification badge count
   */
  static async getUnreadCount(userId: string) {
    const unreadCount = await prisma.notification.count({
      where: { userId, isRead: false },
    });
    return { unreadCount };
  }

  /**
   * Mark single notification as read
   */
  static async markAsRead(notificationId: string, userId: string) {
    const notification = await prisma.notification.findUnique({
      where: { id: notificationId },
    });

    if (!notification) {
      throw AppError.notFound('Notification not found');
    }

    if (notification.userId !== userId) {
      throw AppError.forbidden('You do not have permission to modify this notification');
    }

    const updated = await prisma.notification.update({
      where: { id: notificationId },
      data: { isRead: true },
    });

    const unreadCount = await prisma.notification.count({
      where: { userId, isRead: false },
    });

    return { notification: updated, unreadCount };
  }

  /**
   * Mark all unread notifications for a user as read
   */
  static async markAllAsRead(userId: string) {
    await prisma.notification.updateMany({
      where: { userId, isRead: false },
      data: { isRead: true },
    });

    return { success: true, unreadCount: 0 };
  }

  /**
   * Delete a notification
   */
  static async deleteNotification(notificationId: string, userId: string) {
    const notification = await prisma.notification.findUnique({
      where: { id: notificationId },
    });

    if (!notification) {
      throw AppError.notFound('Notification not found');
    }

    if (notification.userId !== userId) {
      throw AppError.forbidden('You do not have permission to delete this notification');
    }

    await prisma.notification.delete({
      where: { id: notificationId },
    });

    const unreadCount = await prisma.notification.count({
      where: { userId, isRead: false },
    });

    return { success: true, unreadCount };
  }

  /**
   * Send a notification inside the school. Admins can send to anyone in it or to a whole group.
   * Teachers can send to a student in a class they take, or to that student's parent.
   */
  static async createNotification(schoolId: string, requester: Requester, input: CreateNotificationInput) {
    const content = {
      title: input.title,
      message: input.message,
      type: input.type,
      link: input.link || null,
    };

    if (input.targetUserId) {
      const target = await prisma.user.findFirst({
        where: { id: input.targetUserId, schoolId, status: 'ACTIVE' },
        select: { id: true },
      });
      if (!target) throw AppError.notFound('This person was not found in your school');

      const taught = await taughtClassesFilter(schoolId, requester);
      if (taught) {
        const student = await prisma.student.findFirst({
          where: {
            schoolId,
            OR: [{ userId: target.id }, { parent: { userId: target.id } }],
            enrollments: { some: { status: 'ACTIVE', ...taught } },
          },
          select: { id: true },
        });
        if (!student) throw AppError.forbidden('You can only write to students you teach and their parents');
      }

      const notification = await prisma.notification.create({ data: { userId: target.id, ...content } });
      return { count: 1, notification };
    }

    if (requester.role === UserRole.TEACHER) {
      throw AppError.forbidden('Only an admin can send to the whole school');
    }

    const users = await prisma.user.findMany({
      where: { schoolId, status: 'ACTIVE', role: { in: AUDIENCES[input.targetAudience!] } },
      select: { id: true },
    });
    const { count } = await prisma.notification.createMany({
      data: users.map((user) => ({ userId: user.id, ...content })),
    });
    return { count, notification: null };
  }
}
