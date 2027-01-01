/**
 * @file teacher-profile.ts
 * @description One teacher's page: contact, what they teach this year, and how those classes did.
 */
import { Prisma, UserRole } from '@prisma/client';
import { prisma } from '../../db/prisma.js';
import { AppError } from '../../utils/apiError.js';
import { averageOf, type Mark } from '../academics/class-results.js';
import type { Requester } from '../students/student-access.js';

interface Teaching {
  classId: string;
  className: string;
  order: number;
  sectionId: string;
  section: string;
  subjectId: string;
  subject: string;
  lessons: number;
}

const classFields = { select: { name: true, numericOrder: true } } as const;

/** Each section and subject they take, with lessons a week. A class with no lessons yet counts too. */
const teachingOf = async (schoolId: string, teacherId: string): Promise<Teaching[]> => {
  const [lessons, given] = await Promise.all([
    prisma.timetable.findMany({
      where: { schoolId, teacherId, academicYear: { isCurrent: true } },
      select: {
        classId: true,
        sectionId: true,
        subjectId: true,
        class: classFields,
        section: { select: { name: true } },
        subject: { select: { name: true } },
      },
    }),
    prisma.classSubject.findMany({
      where: { schoolId, teacherId },
      select: {
        classId: true,
        subjectId: true,
        class: { select: { ...classFields.select, sections: { select: { id: true, name: true } } } },
        subject: { select: { name: true } },
      },
    }),
  ]);
  const all = new Map<string, Teaching>();
  for (const l of lessons) {
    const key = `${l.sectionId}:${l.subjectId}`;
    const entry = all.get(key) ?? {
      classId: l.classId,
      className: l.class.name,
      order: l.class.numericOrder,
      sectionId: l.sectionId,
      section: l.section.name,
      subjectId: l.subjectId,
      subject: l.subject.name,
      lessons: 0,
    };
    entry.lessons += 1;
    all.set(key, entry);
  }
  const taken = new Set(lessons.map((l) => `${l.classId}:${l.subjectId}`));
  for (const g of given.filter((c) => !taken.has(`${c.classId}:${c.subjectId}`))) {
    for (const s of g.class.sections) {
      all.set(`${s.id}:${g.subjectId}`, {
        classId: g.classId,
        className: g.class.name,
        order: g.class.numericOrder,
        sectionId: s.id,
        section: s.name,
        subjectId: g.subjectId,
        subject: g.subject.name,
        lessons: 0,
      });
    }
  }
  return [...all.values()].sort(
    (a, b) => a.order - b.order || a.section.localeCompare(b.section) || a.subject.localeCompare(b.subject),
  );
};

/** The average in their own subject for each section, from the latest exam that has marks. */
const resultsOf = async (schoolId: string, teaching: Teaching[]) => {
  if (!teaching.length) return null;
  const papers: Prisma.ExamSubjectWhereInput[] = teaching.map(({ classId, subjectId }) => ({ classId, subjectId }));
  const sections = [...new Set(teaching.map((t) => t.sectionId))];
  const student: Prisma.StudentWhereInput = { enrollments: { some: { status: 'ACTIVE', sectionId: { in: sections } } } };
  const exam = await prisma.exam.findFirst({
    where: { schoolId, academicYear: { isCurrent: true }, subjects: { some: { OR: papers, results: { some: { student } } } } },
    orderBy: { startDate: 'desc' },
    select: {
      name: true,
      subjects: {
        where: { OR: papers },
        select: {
          subjectId: true,
          maxMarks: true,
          results: {
            where: { student },
            select: {
              marksObtained: true,
              student: { select: { enrollments: { where: { status: 'ACTIVE' }, take: 1, select: { sectionId: true } } } },
            },
          },
        },
      },
    },
  });
  if (!exam) return null;

  const marks = new Map<string, Mark[]>();
  for (const paper of exam.subjects) {
    for (const r of paper.results) {
      const key = `${r.student.enrollments[0]?.sectionId}:${paper.subjectId}`;
      marks.set(key, [...(marks.get(key) ?? []), { marks: r.marksObtained, outOf: paper.maxMarks }]);
    }
  }
  return { exam: exam.name, marks };
};

/** Other teachers don't see the home address or the last sign-in. */
export const teacherProfile = async (schoolId: string, teacherId: string, requester?: Requester) => {
  const teacher = await prisma.teacher.findFirst({
    where: { id: teacherId, schoolId },
    include: { user: { select: { id: true, name: true, email: true, status: true, avatarUrl: true, lastLoginAt: true } } },
  });
  if (!teacher) throw AppError.notFound('Teacher not found');

  const teaching = await teachingOf(schoolId, teacherId);
  const [results, sizes, homework] = await Promise.all([
    resultsOf(schoolId, teaching),
    prisma.enrollment.groupBy({
      by: ['sectionId'],
      where: { schoolId, status: 'ACTIVE', student: { status: 'ACTIVE' }, sectionId: { in: teaching.map((t) => t.sectionId) } },
      _count: { _all: true },
    }),
    prisma.assignment.count({ where: { schoolId, teacherId, academicYear: { isCurrent: true } } }),
  ]);
  const students = new Map(sizes.map((s) => [s.sectionId, s._count._all]));
  const seesAll = requester?.role !== UserRole.TEACHER || requester.userId === teacher.userId;

  return {
    id: teacher.id,
    employeeId: teacher.employeeId,
    name: teacher.user.name,
    email: teacher.user.email,
    avatarUrl: teacher.user.avatarUrl,
    status: teacher.user.status,
    phone: teacher.phone,
    designation: teacher.designation,
    qualification: teacher.qualification,
    joiningDate: teacher.joiningDate,
    address: seesAll ? teacher.address : null,
    lastLoginAt: seesAll ? teacher.user.lastLoginAt : null,
    lessonsAWeek: teaching.reduce((sum, t) => sum + t.lessons, 0),
    // The same child can be taught two subjects, so sections are counted once
    students: [...students.values()].reduce((sum, n) => sum + n, 0),
    homework,
    exam: results?.exam ?? null,
    teaching: teaching.map(({ order: _order, ...t }) => ({
      ...t,
      students: students.get(t.sectionId) ?? 0,
      average: averageOf(results?.marks.get(`${t.sectionId}:${t.subjectId}`) ?? []),
    })),
  };
};
