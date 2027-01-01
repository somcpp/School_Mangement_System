/**
 * @file student-access.ts
 * @description Row-level authorization for student-owned data (profile, report cards, submissions).
 * Admins may read any student in their school, a teacher the students in classes they take,
 * a student only their own record, and a parent only their linked children.
 */

import { UserRole } from '@prisma/client';
import { prisma } from '../../db/prisma.js';
import { taughtClassesFilter } from '../teachers/teacher-access.js';
import { AppError } from '../../utils/apiError.js';

export interface Requester {
  userId: string;
  role: UserRole;
}

const isSelfServiceRole = (role: UserRole) => role === UserRole.STUDENT || role === UserRole.PARENT;

/**
 * Throws 404 (not 403) when the requester may not see the student, so student IDs
 * cannot be probed for existence.
 */
export async function assertCanAccessStudent(
  schoolId: string,
  requester: Requester | undefined,
  studentId: string
): Promise<void> {
  if (!requester) return;

  if (requester.role === UserRole.TEACHER) {
    const taught = await taughtClassesFilter(schoolId, requester);
    const student = await prisma.student.findFirst({
      where: { id: studentId, schoolId, enrollments: { some: { status: 'ACTIVE', ...taught } } },
      select: { id: true },
    });
    if (!student) throw AppError.notFound('Student not found');
    return;
  }
  if (!isSelfServiceRole(requester.role)) return;

  const student = await prisma.student.findFirst({
    where: { id: studentId, schoolId },
    select: { userId: true, parent: { select: { userId: true } } },
  });

  const allowed =
    !!student &&
    (requester.role === UserRole.STUDENT
      ? student.userId === requester.userId
      : student.parent?.userId === requester.userId);

  if (!allowed) throw AppError.notFound('Student not found');
}

/**
 * Resolves the student IDs a self-service requester is allowed to see
 * (own record for STUDENT, linked children for PARENT). Returns null for staff (no restriction).
 */
export async function getAccessibleStudentIds(
  schoolId: string,
  requester: Requester | undefined
): Promise<string[] | null> {
  if (!requester || !isSelfServiceRole(requester.role)) return null;

  const students = await prisma.student.findMany({
    where:
      requester.role === UserRole.STUDENT
        ? { schoolId, userId: requester.userId }
        : { schoolId, parent: { userId: requester.userId } },
    select: { id: true },
    take: 20,
  });
  return students.map((s) => s.id);
}

/**
 * The students a student or parent may see, and the sections those students are in now.
 * With `studentId`, only that one of them: a parent looking at one child.
 * Returns null for staff.
 */
export async function getFamilyPlaces(schoolId: string, requester: Requester | undefined, studentId?: string) {
  const allowed = await getAccessibleStudentIds(schoolId, requester);
  if (!allowed) return null;
  const studentIds = studentId ? allowed.filter((id) => id === studentId) : allowed;

  const enrollments = await prisma.enrollment.findMany({
    where: { schoolId, studentId: { in: studentIds }, status: 'ACTIVE' },
    select: { sectionId: true },
    distinct: ['sectionId'],
  });
  return { studentIds, sectionIds: enrollments.map((e) => e.sectionId) };
}
