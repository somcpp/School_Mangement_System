/**
 * @file section-overview.ts
 * @description One section on one page: who is in it, who teaches it, attendance and results.
 */
import { prisma } from '../../db/prisma.js';
import { AppError } from '../../utils/apiError.js';
import { attendanceRate, type StatusCount } from '../../utils/attendance.js';
import type { Requester } from '../students/student-access.js';
import { attendanceOf, NEEDED } from '../students/student-attendance.js';
import { assertTeaches } from '../teachers/teacher-access.js';
import { latestSectionResults } from './class-results.js';

const teacherName = { select: { id: true, user: { select: { name: true } } } } as const;

/** The last ten registers, oldest first, for a small chart. */
const lastDays = async (schoolId: string, sectionId: string) => {
  const registers = await prisma.attendance.findMany({
    where: { schoolId, sectionId, academicYear: { isCurrent: true } },
    orderBy: { date: 'desc' },
    take: 10,
    select: { date: true, records: { select: { status: true } } },
  });
  return registers.reverse().map((r) => ({
    date: r.date.toISOString().slice(0, 10),
    rate: attendanceRate(r.records.map(({ status }) => ({ status, count: 1 }))),
  }));
};

/** Everything about one section. A teacher may open only a class they take. */
export const sectionOverview = async (schoolId: string, sectionId: string, requester?: Requester) => {
  const section = await prisma.section.findFirst({
    where: { id: sectionId, schoolId },
    select: { id: true, name: true, roomNumber: true, capacity: true, classId: true, class: { select: { name: true } } },
  });
  if (!section) throw AppError.notFound('Section not found');
  await assertTeaches(schoolId, requester, { classId: section.classId, sectionId });

  const inSection = { schoolId, status: 'ACTIVE', enrollments: { some: { sectionId, status: 'ACTIVE' } } } as const;
  const [enrollments, attendance, days, results, classSubjects, lessons] = await Promise.all([
    prisma.enrollment.findMany({
      where: { schoolId, sectionId, status: 'ACTIVE', student: { status: 'ACTIVE' } },
      take: 200,
      select: {
        rollNumber: true,
        student: { select: { id: true, firstName: true, lastName: true, user: { select: { avatarUrl: true } } } },
      },
    }),
    attendanceOf(inSection),
    lastDays(schoolId, sectionId),
    latestSectionResults(schoolId, section.classId, sectionId),
    prisma.classSubject.findMany({
      where: { schoolId, classId: section.classId },
      select: { subject: { select: { id: true, name: true } }, teacher: teacherName },
    }),
    prisma.timetable.findMany({
      where: { schoolId, sectionId, academicYear: { isCurrent: true } },
      select: { subject: { select: { id: true, name: true } }, teacher: teacherName },
    }),
  ]);

  // The timetable says who really teaches this section. The class list fills in the rest.
  const subjects = new Map<string, { id: string; name: string; teacher: { id: string; name: string } | null; lessons: number }>();
  const add = ({ subject, teacher }: (typeof classSubjects)[number], count: number) => {
    const entry = subjects.get(subject.id) ?? { ...subject, teacher: null, lessons: 0 };
    entry.teacher ??= teacher && { id: teacher.id, name: teacher.user.name };
    entry.lessons += count;
    subjects.set(subject.id, entry);
  };
  lessons.forEach((l) => add(l, 1));
  classSubjects.forEach((c) => add(c, 0));

  const counts: StatusCount[] = [...attendance.values()].flatMap((a) => a.counts);
  return {
    id: section.id,
    name: section.name,
    classId: section.classId,
    className: section.class.name,
    roomNumber: section.roomNumber,
    capacity: section.capacity,
    attendance: { needed: NEEDED, rate: attendanceRate(counts), days },
    exam: results && { name: results.name, average: results.average },
    subjects: [...subjects.values()]
      .map((s) => ({ ...s, average: results?.bySubject.get(s.id) ?? null }))
      .sort((a, b) => b.lessons - a.lessons || a.name.localeCompare(b.name)),
    students: enrollments
      .map(({ rollNumber, student }) => ({
        id: student.id,
        name: `${student.firstName} ${student.lastName}`,
        avatarUrl: student.user?.avatarUrl ?? null,
        rollNumber,
        attendance: attendance.get(student.id)?.rate ?? null,
        average: results?.byStudent.get(student.id) ?? null,
      }))
      .sort((a, b) => Number(a.rollNumber ?? 1e6) - Number(b.rollNumber ?? 1e6) || a.name.localeCompare(b.name)),
  };
};
