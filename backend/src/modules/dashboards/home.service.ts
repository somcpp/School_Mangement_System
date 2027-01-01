/**
 * @file home.service.ts
 * @description What the staff home screens show. Each answers one question: "Is today under
 * control?" for the school admin, and "What is next, and what do I owe?" for a teacher.
 */
import { DayOfWeek, ExamStatus, Prisma } from '@prisma/client';
import { prisma } from '../../db/prisma.js';
import { AppError } from '../../utils/apiError.js';
import { attendanceRate, type StatusCount } from '../../utils/attendance.js';
import { todayInIndia } from '../../utils/dates.js';

const DAYS: DayOfWeek[] = ['SUNDAY', 'MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY'];
const round = (n: number) => Math.round(n * 10) / 10;

const groupBy = <T>(items: T[], key: (item: T) => string) => {
  const groups = new Map<string, T[]>();
  for (const item of items) groups.set(key(item), [...(groups.get(key(item)) ?? []), item]);
  return groups;
};

/** Registers of one day, by section. */
const registersOn = async (where: Prisma.AttendanceWhereInput) => {
  const registers = await prisma.attendance.findMany({
    where,
    select: { sectionId: true, records: { select: { status: true } } },
  });
  return new Map(
    registers.map((r) => {
      const counts = new Map<string, StatusCount>();
      for (const { status } of r.records) {
        const seen = counts.get(status) ?? { status, count: 0 };
        seen.count++;
        counts.set(status, seen);
      }
      return [
        r.sectionId,
        { rate: attendanceRate([...counts.values()]), absent: counts.get('ABSENT')?.count ?? 0, counts: [...counts.values()] },
      ];
    }),
  );
};

/** Average percentage for each subject in each class, in one exam. */
const averagesOf = (
  papers: { maxMarks: Prisma.Decimal; class: { name: string; numericOrder: number }; subject: { name: string }; results: { marksObtained: Prisma.Decimal }[] }[],
) =>
  papers
    .filter((p) => p.results.length)
    .map((p) => ({
      className: p.class.name,
      order: p.class.numericOrder,
      subject: p.subject.name,
      average: round(
        p.results
          .reduce((sum, r) => sum.plus(r.marksObtained), new Prisma.Decimal(0))
          .dividedBy(p.results.length)
          .dividedBy(p.maxMarks)
          .times(100)
          .toNumber(),
      ),
    }));

export class HomeService {
  static async forAdmin(schoolId: string) {
    const today = todayInIndia();
    const weekday = DAYS[today.getUTCDay()];
    const year = await prisma.academicYear.findFirst({
      where: { schoolId, isCurrent: true },
      select: { id: true, startDate: true },
    });

    const [students, teachers, sections, lessons, registers, months, exams, missingTeachers] = await Promise.all([
      prisma.student.count({ where: { schoolId, status: 'ACTIVE' } }),
      prisma.teacher.count({ where: { schoolId } }),
      prisma.section.findMany({
        where: { schoolId },
        select: {
          id: true,
          name: true,
          class: { select: { id: true, name: true, numericOrder: true } },
          _count: { select: { enrollments: { where: { status: 'ACTIVE' } } } },
        },
        orderBy: [{ class: { numericOrder: 'asc' } }, { class: { name: 'asc' } }, { name: 'asc' }],
      }),
      prisma.timetable.findMany({
        where: { schoolId, academicYear: { isCurrent: true }, dayOfWeek: weekday },
        select: {
          id: true, sectionId: true, startTime: true, endTime: true, roomNumber: true, teacherId: true,
          subject: { select: { name: true } },
          teacher: { select: { user: { select: { name: true } } } },
        },
        orderBy: { startTime: 'asc' },
      }),
      registersOn({ schoolId, date: today }),
      year
        ? prisma.$queryRaw<{ month: string; status: StatusCount['status']; count: number }[]>`
            SELECT to_char(a."date", 'YYYY-MM') AS month, r."status"::text AS status, COUNT(*)::int AS count
            FROM "AttendanceRecord" r JOIN "Attendance" a ON a."id" = r."attendanceId"
            WHERE a."schoolId" = ${schoolId} AND a."date" >= ${year.startDate}
            GROUP BY 1, 2 ORDER BY 1`
        : [],
      prisma.exam.findMany({
        where: { schoolId, academicYear: { isCurrent: true } },
        select: { id: true, name: true, startDate: true, endDate: true, status: true },
        orderBy: { startDate: 'asc' },
      }),
      prisma.classSubject.count({ where: { schoolId, teacherId: null } }),
    ]);

    const latest = [...exams].reverse().find((e) => e.status === ExamStatus.PUBLISHED);
    const papers = latest
      ? await prisma.examSubject.findMany({
          where: { examId: latest.id, exam: { schoolId } },
          select: {
            maxMarks: true,
            class: { select: { name: true, numericOrder: true } },
            subject: { select: { name: true } },
            results: { select: { marksObtained: true } },
          },
        })
      : [];

    const byMonth = groupBy(months, (m) => m.month);
    return {
      date: today,
      counts: { students, teachers, sections: sections.length },
      attendance: {
        rate: attendanceRate([...registers.values()].flatMap((r) => r.counts)),
        absent: [...registers.values()].reduce((sum, r) => sum + r.absent, 0),
        taken: registers.size,
        months: [...byMonth].map(([month, counts]) => ({ month, rate: attendanceRate(counts) })),
      },
      sections: sections.map((s) => ({
        id: s.id,
        classId: s.class.id,
        className: s.class.name,
        name: s.name,
        students: s._count.enrollments,
        taken: registers.has(s.id),
        rate: registers.get(s.id)?.rate ?? null,
        absent: registers.get(s.id)?.absent ?? 0,
      })),
      lessons: lessons.map((l) => ({
        id: l.id,
        sectionId: l.sectionId,
        start: l.startTime,
        end: l.endTime,
        room: l.roomNumber,
        subject: l.subject.name,
        teacher: l.teacher?.user.name ?? null,
      })),
      waiting: {
        lessonsWithoutTeacher: lessons.filter((l) => !l.teacherId).length,
        subjectsWithoutTeacher: missingTeachers,
        resultsToPublish: exams
          .filter((e) => e.endDate < today && e.status !== ExamStatus.PUBLISHED)
          .map(({ id, name }) => ({ id, name })),
      },
      exams: exams.filter((e) => e.endDate >= today),
      results: latest ? { examId: latest.id, name: latest.name, averages: averagesOf(papers) } : null,
    };
  }

  static async forTeacher(schoolId: string, userId: string) {
    const today = todayInIndia();
    const teacher = await prisma.teacher.findFirst({
      where: { schoolId, userId },
      select: { id: true, classSubjects: { where: { schoolId }, select: { classId: true, subjectId: true } } },
    });
    if (!teacher) throw AppError.notFound('Teacher profile not found');

    const taught = await prisma.timetable.findMany({
      where: { schoolId, teacherId: teacher.id, academicYear: { isCurrent: true } },
      select: { sectionId: true, subject: { select: { name: true } } },
      distinct: ['sectionId', 'subjectId'],
    });
    const mine: Prisma.ExamSubjectWhereInput[] = teacher.classSubjects.map(({ classId, subjectId }) => ({ classId, subjectId }));

    const [sections, registers, toCheck, papers] = await Promise.all([
      prisma.section.findMany({
        where: {
          schoolId,
          OR: [{ id: { in: taught.map((t) => t.sectionId) } }, { classId: { in: teacher.classSubjects.map((c) => c.classId) } }],
        },
        select: {
          id: true,
          name: true,
          class: { select: { id: true, name: true } },
          _count: { select: { enrollments: { where: { status: 'ACTIVE' } } } },
        },
        orderBy: [{ class: { numericOrder: 'asc' } }, { class: { name: 'asc' } }, { name: 'asc' }],
      }),
      registersOn({ schoolId, date: today }),
      prisma.assignment.findMany({
        where: { schoolId, teacherId: teacher.id, submissions: { some: { gradedAt: null } } },
        select: {
          id: true,
          title: true,
          class: { select: { name: true } },
          section: { select: { name: true } },
          _count: { select: { submissions: { where: { gradedAt: null } } } },
        },
        orderBy: { dueDate: 'asc' },
        take: 4,
      }),
      mine.length
        ? prisma.examSubject.findMany({
            where: { OR: mine, exam: { schoolId, academicYear: { isCurrent: true }, startDate: { lte: today } } },
            select: {
              id: true,
              classId: true,
              maxMarks: true,
              class: { select: { name: true, numericOrder: true } },
              subject: { select: { name: true } },
              exam: { select: { id: true, name: true, status: true, startDate: true } },
              results: { select: { marksObtained: true } },
            },
            orderBy: { exam: { startDate: 'asc' } },
          })
        : [],
    ]);

    const inClass = new Map<string, number>();
    for (const s of sections) inClass.set(s.class.id, (inClass.get(s.class.id) ?? 0) + s._count.enrollments);
    const byExam = groupBy(papers, (p) => p.exam.id);

    return {
      teacherId: teacher.id,
      date: today,
      sections: sections.map((s) => ({
        id: s.id,
        classId: s.class.id,
        className: s.class.name,
        name: s.name,
        students: s._count.enrollments,
        subjects: taught.filter((t) => t.sectionId === s.id).map((t) => t.subject.name),
        taken: registers.has(s.id),
        rate: registers.get(s.id)?.rate ?? null,
      })),
      toCheck: toCheck.map((a) => ({
        id: a.id,
        title: a.title,
        className: `${a.class.name} ${a.section.name}`,
        count: a._count.submissions,
      })),
      marksToEnter: papers
        .filter((p) => p.exam.status !== ExamStatus.PUBLISHED && p.results.length < (inClass.get(p.classId) ?? 0))
        .map((p) => ({
          id: p.id,
          examId: p.exam.id,
          exam: p.exam.name,
          className: p.class.name,
          subject: p.subject.name,
          entered: p.results.length,
          total: inClass.get(p.classId) ?? 0,
        })),
      results: [...byExam.values()]
        .map((list) => ({ examId: list[0].exam.id, name: list[0].exam.name, averages: averagesOf(list) }))
        .filter((e) => e.averages.length)
        .slice(-2),
    };
  }
}
