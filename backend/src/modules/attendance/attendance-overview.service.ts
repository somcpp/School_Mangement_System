/**
 * @file attendance-overview.service.ts
 * @description Attendance across classes: one day at a glance, the last few school days, and who
 * is below the 75% needed. An admin sees every class, a teacher only the ones they take.
 */
import { Prisma } from '@prisma/client';
import { prisma } from '../../db/prisma.js';
import { AppError } from '../../utils/apiError.js';
import { attendanceRate, type StatusCount } from '../../utils/attendance.js';
import type { Requester } from '../students/student-access.js';
import { assertTeaches, taughtClassesFilter } from '../teachers/teacher-access.js';

const NEEDED = 75;
const RECENT_DAYS = 5;
const day = (date: Date) => date.toISOString().slice(0, 10);

const groupBy = <T>(items: T[], key: (item: T) => string) => {
  const groups = new Map<string, T[]>();
  for (const item of items) {
    const group = groups.get(key(item));
    if (group) group.push(item);
    else groups.set(key(item), [item]);
  }
  return groups;
};

/** Registers with how often each status appears in them. Two queries, however many registers. */
const registersWith = async (where: Prisma.AttendanceWhereInput) => {
  const [registers, rows] = await Promise.all([
    prisma.attendance.findMany({ where, select: { id: true, sectionId: true, date: true }, orderBy: { date: 'asc' } }),
    prisma.attendanceRecord.groupBy({ by: ['attendanceId', 'status'], where: { attendance: where }, _count: { _all: true } }),
  ]);
  const counts = groupBy(rows, (r) => r.attendanceId);
  return registers.map((r) => ({
    sectionId: r.sectionId,
    date: day(r.date),
    counts: (counts.get(r.id) ?? []).map((c): StatusCount => ({ status: c.status, count: c._count._all })),
  }));
};

const howMany = (counts: StatusCount[], status: StatusCount['status']) =>
  counts.reduce((sum, c) => (c.status === status ? sum + c.count : sum), 0);

export class AttendanceOverviewService {
  static async forDay(schoolId: string, date: string, requester?: Requester) {
    const taught = await taughtClassesFilter(schoolId, requester);
    const sections = await prisma.section.findMany({
      where: {
        schoolId,
        ...(taught && { OR: [{ classId: taught.OR[0].classId }, { id: taught.OR[1].sectionId }] }),
      },
      select: {
        id: true,
        name: true,
        class: { select: { id: true, name: true } },
        _count: { select: { enrollments: { where: { status: 'ACTIVE' } } } },
      },
      orderBy: [{ class: { numericOrder: 'asc' } }, { class: { name: 'asc' } }, { name: 'asc' }],
    });
    const mine = { schoolId, sectionId: { in: sections.map((s) => s.id) } };

    const recent = await prisma.attendance.findMany({
      where: { ...mine, date: { lte: new Date(date) } },
      distinct: ['date'],
      orderBy: { date: 'desc' },
      take: RECENT_DAYS,
      select: { date: true },
    });
    const [registers, yearRows] = await Promise.all([
      registersWith({ ...mine, date: { in: recent.map((r) => r.date) } }),
      prisma.attendanceRecord.groupBy({
        by: ['studentId', 'status'],
        where: { attendance: { ...mine, academicYear: { isCurrent: true } }, student: { schoolId, status: 'ACTIVE' } },
        _count: { _all: true },
      }),
    ]);

    const rates = new Map(
      [...groupBy(yearRows, (r) => r.studentId)].map(([id, rows]) => [
        id,
        attendanceRate(rows.map((r) => ({ status: r.status, count: r._count._all }))),
      ]),
    );
    const lowIds = [...rates].filter(([, rate]) => rate !== null && rate < NEEDED).map(([id]) => id);
    const low = await prisma.student.findMany({
      where: { schoolId, id: { in: lowIds } },
      select: {
        id: true,
        firstName: true,
        lastName: true,
        enrollments: {
          where: { status: 'ACTIVE' },
          select: { class: { select: { name: true } }, section: { select: { name: true } } },
          take: 1,
        },
      },
    });

    const today = new Map(registers.filter((r) => r.date === date).map((r) => [r.sectionId, r.counts]));
    const all = [...today.values()].flat();
    const byDay = groupBy(registers, (r) => r.date);

    return {
      date,
      needed: NEEDED,
      total: {
        rate: attendanceRate(all),
        present: howMany(all, 'PRESENT'),
        absent: howMany(all, 'ABSENT'),
        late: howMany(all, 'LATE'),
        taken: today.size,
        sections: sections.length,
      },
      sections: sections.map((s) => {
        const counts = today.get(s.id);
        return {
          id: s.id,
          name: s.name,
          classId: s.class.id,
          className: s.class.name,
          students: s._count.enrollments,
          taken: Boolean(counts),
          absent: counts ? howMany(counts, 'ABSENT') : 0,
          rate: counts ? attendanceRate(counts) : null,
        };
      }),
      days: [...byDay].map(([date, list]) => ({ date, rate: attendanceRate(list.flatMap((r) => r.counts)) })),
      low: low
        .map((s) => ({
          id: s.id,
          name: `${s.firstName} ${s.lastName}`,
          className: s.enrollments[0] ? `${s.enrollments[0].class.name} ${s.enrollments[0].section.name}` : null,
          rate: rates.get(s.id) as number,
        }))
        .sort((a, b) => a.rate - b.rate),
    };
  }

  /** Every register of one class this school year. */
  static async sectionDays(schoolId: string, sectionId: string, requester?: Requester) {
    const section = await prisma.section.findFirst({ where: { id: sectionId, schoolId }, select: { classId: true } });
    if (!section) throw AppError.notFound('Section not found');
    await assertTeaches(schoolId, requester, { classId: section.classId, sectionId });

    const registers = await registersWith({ schoolId, sectionId, academicYear: { isCurrent: true } });
    return registers.map((r) => ({ date: r.date, rate: attendanceRate(r.counts), absent: howMany(r.counts, 'ABSENT') }));
  }
}
