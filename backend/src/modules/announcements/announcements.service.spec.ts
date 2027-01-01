import { beforeEach, describe, expect, it, vi } from 'vitest';
import { UserRole } from '@prisma/client';

vi.mock('../../db/prisma.js', () => ({
  prisma: {
    student: { findMany: vi.fn() },
    teacher: { findFirst: vi.fn() },
    class: { findMany: vi.fn(), findFirst: vi.fn(), count: vi.fn() },
    announcement: { findMany: vi.fn(), create: vi.fn() },
  },
}));

import { prisma } from '../../db/prisma.js';
import { AnnouncementsService } from './announcements.service.js';
import { createAnnouncementSchema } from './announcements.schema.js';

const db = vi.mocked(prisma, true);
const whereOf = () => db.announcement.findMany.mock.calls[0][0]!.where!;

describe('AnnouncementsService.listAnnouncements', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    db.announcement.findMany.mockResolvedValue([] as never);
    db.class.findMany.mockResolvedValue([{ id: 'class-10' }] as never);
  });

  it('shows an admin every notice of their own school', async () => {
    await AnnouncementsService.listAnnouncements('school-1', { userId: 'a', role: UserRole.SCHOOL_ADMIN });
    expect(whereOf()).toEqual({ schoolId: 'school-1', isPublished: true });
  });

  it("keeps another class's notice and staff notices from a student", async () => {
    db.student.findMany.mockResolvedValue([{ id: 'stu-1' }] as never);
    await AnnouncementsService.listAnnouncements('school-1', { userId: 's', role: UserRole.STUDENT });
    expect(db.class.findMany.mock.calls[0][0]!.where).toMatchObject({
      schoolId: 'school-1',
      enrollments: { some: { status: 'ACTIVE', studentId: { in: ['stu-1'] } } },
    });
    const [, forMe] = whereOf().OR!;
    expect(forMe.targetAudience).toEqual({ in: ['ALL', 'CLASS', 'STUDENTS'] });
    expect(forMe.OR).toEqual([
      { targetClassId: { in: ['class-10'] } },
      { targetClassId: null, targetAudience: { not: 'CLASS' } },
    ]);
  });

  it('refuses a teacher writing to a class they do not take', async () => {
    db.class.findFirst.mockResolvedValue({ id: 'class-9' } as never);
    db.class.count.mockResolvedValue(1 as never);
    db.teacher.findFirst.mockResolvedValue(null);
    await expect(
      AnnouncementsService.createAnnouncement(
        'school-1',
        't',
        { title: 'Hi', content: 'Hello', targetAudience: 'CLASS', targetClassId: 'class-9', priority: 'NORMAL' },
        { userId: 't', role: UserRole.TEACHER }
      )
    ).rejects.toMatchObject({ statusCode: 403 });
    expect(db.announcement.create).not.toHaveBeenCalled();
  });

  it('needs a class when the notice is for one class', () => {
    const body = { title: 'Hi', content: 'Hello', targetAudience: 'CLASS' };
    expect(createAnnouncementSchema.safeParse({ body }).success).toBe(false);
  });
});
