/**
 * @file student-attendance.ts
 * @description Attendance this school year for many students at once, and the totals beside the student list.
 */
import { Prisma } from '@prisma/client';
import { prisma } from '../../db/prisma.js';
import { attendanceRate, COUNTED, type StatusCount } from '../../utils/attendance.js';
import { taughtClassesFilter } from '../teachers/teacher-access.js';
import type { Requester } from './student-access.js';

/** Below this, a student may not sit the board exams. */
export const NEEDED = 75;

export interface StudentAttendance {
  /** Null when nothing was recorded this year. */
  rate: number | null;
  days: number;
  counts: StatusCount[];
}

/** One grouped query for everyone who matches, keyed by student id. */
export const attendanceOf = async (student: Prisma.StudentWhereInput): Promise<Map<string, StudentAttendance>> => {
  const groups = await prisma.attendanceRecord.groupBy({
    by: ['studentId', 'status'],
    where: { student, attendance: { academicYear: { isCurrent: true } } },
    _count: { _all: true },
  });
  const counts = new Map<string, StatusCount[]>();
  for (const g of groups) {
    counts.set(g.studentId, [...(counts.get(g.studentId) ?? []), { status: g.status, count: g._count._all }]);
  }
  return new Map(
    [...counts].map(([id, list]) => [
      id,
      {
        rate: attendanceRate(list),
        days: list.filter((c) => COUNTED.includes(c.status)).reduce((sum, c) => sum + c.count, 0),
        counts: list,
      },
    ]),
  );
};

const belowNeeded = (rates: Map<string, StudentAttendance>) =>
  [...rates]
    .flatMap(([id, { rate }]) => (rate !== null && rate < NEEDED ? [{ id, rate }] : []))
    .sort((a, b) => a.rate - b.rate);

/** Ids of the matching students below the needed attendance, lowest first. */
export const lowAttendance = async (student: Prisma.StudentWhereInput) => belowNeeded(await attendanceOf(student));

/** Totals by class and who needs help. A teacher gets only the classes they take. */
export const studentsSummary = async (schoolId: string, requester?: Requester) => {
  const taught = await taughtClassesFilter(schoolId, requester);
  const enrolled: Prisma.EnrollmentWhereInput = { schoolId, status: 'ACTIVE', student: { status: 'ACTIVE' }, ...taught };
  const active: Prisma.StudentWhereInput = { schoolId, status: 'ACTIVE', enrollments: { some: { status: 'ACTIVE', ...taught } } };

  const [groups, rates] = await Promise.all([
    prisma.enrollment.groupBy({ by: ['classId'], where: enrolled, _count: { _all: true } }),
    attendanceOf(active),
  ]);
  const low = belowNeeded(rates);

  const [classes, lowByClass, lowest] = await Promise.all([
    prisma.class.findMany({
      where: { schoolId, id: { in: groups.map((g) => g.classId) } },
      orderBy: { numericOrder: 'asc' },
      select: { id: true, name: true },
    }),
    prisma.enrollment.groupBy({
      by: ['classId'],
      where: { ...enrolled, studentId: { in: low.map((s) => s.id) } },
      _count: { _all: true },
    }),
    prisma.student.findMany({
      where: { schoolId, id: { in: low.slice(0, 5).map((s) => s.id) } },
      select: {
        id: true,
        firstName: true,
        lastName: true,
        user: { select: { avatarUrl: true } },
        enrollments: {
          where: { status: 'ACTIVE' },
          take: 1,
          select: { class: { select: { name: true } }, section: { select: { name: true } } },
        },
      },
    }),
  ]);
  const byClass = new Map(groups.map((g) => [g.classId, g._count._all]));
  const lowIn = new Map(lowByClass.map((g) => [g.classId, g._count._all]));
  const details = new Map(lowest.map((s) => [s.id, s]));

  return {
    needed: NEEDED,
    total: groups.reduce((sum, g) => sum + g._count._all, 0),
    attendance: attendanceRate([...rates.values()].flatMap((r) => r.counts)),
    low: low.length,
    classes: classes.map((c) => ({ ...c, students: byClass.get(c.id) ?? 0, low: lowIn.get(c.id) ?? 0 })),
    lowest: low.slice(0, 5).flatMap(({ id, rate }) => {
      const s = details.get(id);
      if (!s) return [];
      return {
        id,
        name: `${s.firstName} ${s.lastName}`,
        avatarUrl: s.user?.avatarUrl ?? null,
        class: s.enrollments[0]?.class.name ?? null,
        section: s.enrollments[0]?.section.name ?? null,
        attendance: rate,
      };
    }),
  };
};
