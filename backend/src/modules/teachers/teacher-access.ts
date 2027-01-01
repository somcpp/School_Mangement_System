/**
 * @file teacher-access.ts
 * @description What a teacher may open and change. A teacher takes a class when the school gave
 * them one of its subjects, or when they are on its timetable this year. Admins are not limited.
 */
import { Prisma, UserRole } from '@prisma/client';
import { prisma } from '../../db/prisma.js';
import { AppError } from '../../utils/apiError.js';
import type { Requester } from '../students/student-access.js';

export interface TeachingTarget {
  classId: string;
  sectionId?: string;
  subjectId?: string;
}

const isTeacher = (requester?: Requester): requester is Requester => requester?.role === UserRole.TEACHER;

/** Throws 403 when the signed-in teacher does not take this class (and subject, when given). */
export const assertTeaches = async (
  schoolId: string,
  requester: Requester | undefined,
  { classId, sectionId, subjectId }: TeachingTarget,
): Promise<void> => {
  if (!isTeacher(requester)) return;

  const teacher = await prisma.teacher.findFirst({
    where: {
      schoolId,
      userId: requester.userId,
      OR: [
        { classSubjects: { some: { schoolId, classId, ...(subjectId && { subjectId }) } } },
        {
          timetables: {
            some: {
              schoolId,
              classId,
              academicYear: { isCurrent: true },
              ...(sectionId && { sectionId }),
              ...(subjectId && { subjectId }),
            },
          },
        },
      ],
    },
    select: { id: true },
  });
  if (!teacher) {
    throw AppError.forbidden(subjectId ? 'You do not teach this subject in this class' : 'You do not teach this class');
  }
};

/**
 * Limits a query to the classes a teacher takes. Works on any record with `classId` and
 * `sectionId`. Returns null for everyone else, meaning no limit.
 */
export const taughtClassesFilter = async (schoolId: string, requester?: Requester) => {
  if (!isTeacher(requester)) return null;

  const teacher = await prisma.teacher.findFirst({
    where: { schoolId, userId: requester.userId },
    select: {
      classSubjects: { where: { schoolId }, select: { classId: true }, distinct: ['classId'] },
      timetables: {
        where: { schoolId, academicYear: { isCurrent: true } },
        select: { sectionId: true },
        distinct: ['sectionId'],
      },
    },
  });
  return {
    OR: [
      { classId: { in: teacher?.classSubjects.map((c) => c.classId) ?? [] } },
      { sectionId: { in: teacher?.timetables.map((t) => t.sectionId) ?? [] } },
    ],
  } satisfies Prisma.EnrollmentWhereInput & Prisma.AssignmentWhereInput;
};
