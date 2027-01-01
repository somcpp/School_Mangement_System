/**
 * @file announcements.service.ts
 * @description Announcements service for broadcasting messages across school roles.
 */

import { prisma } from '../../db/prisma.js';
import { assertInSchool } from '../../utils/school-refs.js';
import { getAccessibleStudentIds, type Requester } from '../students/student-access.js';
import { assertTeaches } from '../teachers/teacher-access.js';
import { AppError } from '../../utils/apiError.js';
import { CreateAnnouncementInput, UpdateAnnouncementInput } from './announcements.schema.js';
import { AudienceType, Prisma, UserRole } from '@prisma/client';

const AUDIENCE_OF: Partial<Record<UserRole, AudienceType>> = {
  TEACHER: AudienceType.TEACHERS,
  STUDENT: AudienceType.STUDENTS,
  PARENT: AudienceType.PARENTS,
};

export class AnnouncementsService {
  /**
   * Create and publish announcement
   */
  static async createAnnouncement(
    schoolId: string,
    authorUserId: string,
    input: CreateAnnouncementInput,
    requester?: Requester
  ) {
    if (input.targetClassId) {
      await assertInSchool(schoolId, { classId: input.targetClassId });
      await assertTeaches(schoolId, requester, { classId: input.targetClassId });
    }
    return prisma.announcement.create({
      data: {
        schoolId,
        authorId: authorUserId,
        title: input.title,
        content: input.content,
        targetAudience: input.targetAudience,
        targetClassId: input.targetClassId || null,
        priority: input.priority,
        isPublished: true,
      },
      include: {
        author: { select: { id: true, name: true, role: true } },
      },
    });
  }

  /**
   * The newest notices this person should see. A notice for one class reaches only that class:
   * its students, their parents and its teachers.
   */
  static async listAnnouncements(schoolId: string, requester: Requester) {
    const where: Prisma.AnnouncementWhereInput = { schoolId, isPublished: true };

    const audience = AUDIENCE_OF[requester.role];
    if (audience) {
      const classIds = await this.classIdsOf(schoolId, requester);
      where.OR = [
        { authorId: requester.userId },
        {
          targetAudience: { in: [AudienceType.ALL, AudienceType.CLASS, audience] },
          OR: [{ targetClassId: { in: classIds } }, { targetClassId: null, targetAudience: { not: AudienceType.CLASS } }],
        },
      ];
    }

    const notices = await prisma.announcement.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      take: 100,
      include: { author: { select: { id: true, name: true, role: true } } },
    });

    const targets = [...new Set(notices.flatMap((n) => n.targetClassId ?? []))];
    const classes = targets.length
      ? await prisma.class.findMany({ where: { schoolId, id: { in: targets } }, select: { id: true, name: true } })
      : [];
    const names = new Map(classes.map((c) => [c.id, c.name]));
    return notices.map((n) => ({ ...n, targetClassName: n.targetClassId ? (names.get(n.targetClassId) ?? null) : null }));
  }

  /** The classes a teacher takes, or the ones a family's students are in. */
  private static async classIdsOf(schoolId: string, requester: Requester) {
    const studentIds = await getAccessibleStudentIds(schoolId, requester);
    const teacher = { userId: requester.userId };
    const classes = await prisma.class.findMany({
      where: {
        schoolId,
        ...(studentIds
          ? { enrollments: { some: { status: 'ACTIVE', studentId: { in: studentIds } } } }
          : {
              OR: [
                { classSubjects: { some: { teacher } } },
                { timetables: { some: { teacher, academicYear: { isCurrent: true } } } },
              ],
            }),
      },
      select: { id: true },
    });
    return classes.map((c) => c.id);
  }

  /**
   * Update or unpublish announcement
   */
  static async updateAnnouncement(
    schoolId: string,
    id: string,
    input: UpdateAnnouncementInput
  ) {
    const announcement = await prisma.announcement.findFirst({ where: { id, schoolId } });
    if (!announcement) throw AppError.notFound('Announcement not found');

    return prisma.announcement.update({
      where: { id },
      data: input,
    });
  }

  /**
   * Delete announcement
   */
  static async deleteAnnouncement(schoolId: string, id: string) {
    const announcement = await prisma.announcement.findFirst({ where: { id, schoolId } });
    if (!announcement) throw AppError.notFound('Announcement not found');

    await prisma.announcement.delete({ where: { id } });
    return { success: true };
  }
}
