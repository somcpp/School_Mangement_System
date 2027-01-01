/**
 * @file results.service.ts
 * @description Reading marks: a family's results, the printable report card, how the classes did,
 * and the mark sheet of one paper.
 */
import { ExamStatus, type Prisma } from '@prisma/client';
import { prisma } from '../../db/prisma.js';
import { AppError } from '../../utils/apiError.js';
import { todayInIndia } from '../../utils/dates.js';
import { assertCanAccessStudent, type Requester } from '../students/student-access.js';
import { assertTeaches, taughtClassesFilter } from '../teachers/teacher-access.js';
import { gradeFor, percentage, seesOnlyPublished, statusOf } from './exam-rules.js';

/** An average over fewer students than this would give away a classmate's marks. */
const SMALLEST_GROUP = 3;

const fullName = (s: { firstName: string; lastName: string }) => `${s.firstName} ${s.lastName}`;
const countGrades = (grades: string[]) =>
  grades.reduce<Record<string, number>>((all, grade) => ({ ...all, [grade]: (all[grade] ?? 0) + 1 }), {});

/** One report card for each exam that has marks for this student, oldest first. */
const reportCards = async (schoolId: string, studentId: string, where: Prisma.ExamWhereInput) => {
  const [student, exams] = await Promise.all([
    prisma.student.findFirst({
      where: { id: studentId, schoolId },
      select: {
        id: true,
        admissionNo: true,
        firstName: true,
        lastName: true,
        school: { select: { name: true, address: true } },
        enrollments: {
          orderBy: { createdAt: 'desc' },
          select: {
            academicYearId: true,
            classId: true,
            rollNumber: true,
            status: true,
            class: { select: { name: true } },
            section: { select: { name: true } },
          },
        },
      },
    }),
    prisma.exam.findMany({
      where: { ...where, schoolId, subjects: { some: { results: { some: { studentId } } } } },
      orderBy: { startDate: 'asc' },
      include: {
        academicYear: { select: { name: true } },
        subjects: {
          orderBy: { examDate: 'asc' },
          include: { subject: { select: { name: true, code: true } }, results: { where: { studentId } } },
        },
      },
    }),
  ]);
  if (!student) throw AppError.notFound('Student not found');

  const averages = await prisma.examResult.groupBy({
    by: ['examSubjectId'],
    where: {
      examSubjectId: { in: exams.flatMap((e) => e.subjects.filter((p) => p.results.length).map((p) => p.id)) },
      student: { schoolId },
    },
    _avg: { marksObtained: true },
    _count: true,
  });
  const averageOf = new Map(
    averages.filter((a) => a._count >= SMALLEST_GROUP).map((a) => [a.examSubjectId, Number(a._avg.marksObtained)]),
  );

  const cards = exams.map((exam) => {
    const place = student.enrollments.find((e) => e.academicYearId === exam.academicYearId);
    const marked = exam.subjects.filter((p) => p.results.length);
    const subjects = marked.map((paper) => {
      const [result] = paper.results;
      const max = Number(paper.maxMarks);
      const marks = Number(result.marksObtained);
      const average = averageOf.get(paper.id);
      return {
        subjectName: paper.subject.name,
        subjectCode: paper.subject.code,
        maxMarks: max,
        passMarks: Number(paper.passMarks),
        marksObtained: marks,
        percentage: percentage(marks, max),
        classAverage: average === undefined ? null : percentage(average, max),
        grade: result.grade ?? gradeFor(percentage(marks, max)),
        isPassed: marks >= Number(paper.passMarks),
        remarks: result.remarks,
      };
    });
    const totalMaxMarks = subjects.reduce((sum, s) => sum + s.maxMarks, 0);
    const totalMarksObtained = subjects.reduce((sum, s) => sum + s.marksObtained, 0);
    const overall = percentage(totalMarksObtained, totalMaxMarks);
    return {
      school: student.school,
      exam: {
        id: exam.id,
        name: exam.name,
        term: exam.term,
        academicYear: exam.academicYear.name,
        startDate: exam.startDate,
        status: statusOf(exam),
      },
      student: {
        id: student.id,
        admissionNo: student.admissionNo,
        fullName: fullName(student),
        class: place?.class.name ?? '-',
        section: place?.section.name ?? '-',
        rollNumber: place?.rollNumber ?? null,
      },
      subjects,
      /** Papers this class sat that have no marks for the student yet, or that the student missed. */
      withoutMarks: exam.subjects
        .filter((p) => !p.results.length && p.classId === place?.classId)
        .map((p) => p.subject.name),
      summary: {
        totalMaxMarks,
        totalMarksObtained,
        percentage: overall,
        overallGrade: gradeFor(overall),
        resultStatus: subjects.every((s) => s.isPassed) ? 'PASS' : 'FAIL',
      },
    };
  });
  return { student, cards };
};

export class ResultsService {
  static async getReportCard(schoolId: string, examId: string, studentId: string, requester?: Requester) {
    // Students may only open their own report card, parents only their children's
    await assertCanAccessStudent(schoolId, requester, studentId);
    const exam = await prisma.exam.findFirst({ where: { id: examId, schoolId }, select: { status: true } });
    if (!exam) throw AppError.notFound('Exam not found');
    if (seesOnlyPublished(requester) && exam.status !== ExamStatus.PUBLISHED) {
      throw AppError.notFound('These results are not published yet');
    }
    const { cards } = await reportCards(schoolId, studentId, { id: examId });
    if (!cards.length) throw AppError.notFound('No marks have been entered for this student yet');
    return cards[0];
  }

  /** Everything the results screen shows for one student: every result so far and the papers ahead. */
  static async getStudentResults(schoolId: string, studentId: string, requester?: Requester) {
    await assertCanAccessStudent(schoolId, requester, studentId);
    const { student, cards } = await reportCards(
      schoolId,
      studentId,
      seesOnlyPublished(requester) ? { status: ExamStatus.PUBLISHED } : {},
    );
    const now = student.enrollments.find((e) => e.status === 'ACTIVE');
    const [upcoming, waiting] = now
      ? await Promise.all([
          prisma.examSubject.findMany({
            where: {
              classId: now.classId,
              examDate: { gte: todayInIndia() },
              exam: { schoolId, academicYearId: now.academicYearId },
            },
            orderBy: [{ examDate: 'asc' }, { startTime: 'asc' }],
            take: 20,
            select: {
              id: true,
              examDate: true,
              startTime: true,
              endTime: true,
              roomNumber: true,
              maxMarks: true,
              subject: { select: { name: true } },
              exam: { select: { id: true, name: true } },
            },
          }),
          prisma.exam.findMany({
            where: {
              schoolId,
              academicYearId: now.academicYearId,
              status: { not: ExamStatus.PUBLISHED },
              endDate: { lt: todayInIndia() },
              subjects: { some: { classId: now.classId } },
            },
            orderBy: { endDate: 'asc' },
            select: { id: true, name: true },
          }),
        ])
      : [[], []];

    return {
      student: {
        id: student.id,
        fullName: fullName(student),
        class: now?.class.name ?? null,
        section: now?.section.name ?? null,
      },
      reportCards: cards,
      upcoming: upcoming.map((p) => ({ ...p, maxMarks: Number(p.maxMarks), subject: p.subject.name })),
      /** Finished exams whose results the school has not published. */
      waiting,
    };
  }

  /**
   * How an exam went, paper by paper and class by class. Admins see every class, teachers the
   * classes they take, with `canEnter` on the papers they teach.
   */
  static async getSummary(schoolId: string, examId: string, requester?: Requester) {
    const exam = await prisma.exam.findFirst({ where: { id: examId, schoolId } });
    if (!exam) throw AppError.notFound('Exam not found');

    const taught = await taughtClassesFilter(schoolId, requester);
    const teaches = taught && {
      OR: [
        { class: { classSubjects: { some: { schoolId, teacher: { userId: requester!.userId } } } } },
        {
          class: {
            timetables: { some: { schoolId, teacher: { userId: requester!.userId }, academicYear: { isCurrent: true } } },
          },
        },
      ],
    };
    const [papers, results, sizes, mine] = await Promise.all([
      prisma.examSubject.findMany({
        where: { examId, exam: { schoolId }, ...teaches },
        orderBy: [{ examDate: 'asc' }, { startTime: 'asc' }, { class: { numericOrder: 'asc' } }],
        include: {
          class: { select: { name: true, numericOrder: true } },
          subject: { select: { name: true } },
        },
      }),
      prisma.examResult.findMany({
        where: { examSubject: { examId, exam: { schoolId }, ...teaches } },
        select: { examSubjectId: true, studentId: true, marksObtained: true },
      }),
      prisma.enrollment.groupBy({
        by: ['classId'],
        where: { schoolId, academicYearId: exam.academicYearId, status: 'ACTIVE' },
        _count: true,
      }),
      taught ? taughtPapers(schoolId, requester!) : null,
    ]);

    const size = new Map(sizes.map((s) => [s.classId, s._count]));
    const marksOf = new Map<string, number[]>();
    for (const r of results) {
      const list = marksOf.get(r.examSubjectId) ?? [];
      list.push(Number(r.marksObtained));
      marksOf.set(r.examSubjectId, list);
    }
    const maxOf = new Map(papers.map((p) => [p.id, { max: Number(p.maxMarks), classId: p.classId }]));

    const perStudent = new Map<string, { classId: string; marks: number; max: number }>();
    for (const r of results) {
      const paper = maxOf.get(r.examSubjectId)!;
      const total = perStudent.get(r.studentId) ?? { classId: paper.classId, marks: 0, max: 0 };
      total.marks += Number(r.marksObtained);
      total.max += paper.max;
      perStudent.set(r.studentId, total);
    }

    const classIds = [...new Map(papers.map((p) => [p.classId, p.class])).entries()].sort(
      ([, a], [, b]) => a.numericOrder - b.numericOrder || a.name.localeCompare(b.name),
    );
    return {
      exam: {
        id: exam.id,
        name: exam.name,
        term: exam.term,
        startDate: exam.startDate,
        endDate: exam.endDate,
        status: statusOf(exam),
      },
      papers: papers.map((p) => {
        const marks = marksOf.get(p.id) ?? [];
        const max = Number(p.maxMarks);
        return {
          id: p.id,
          classId: p.classId,
          className: p.class.name,
          subjectId: p.subjectId,
          subjectName: p.subject.name,
          examDate: p.examDate,
          startTime: p.startTime,
          endTime: p.endTime,
          roomNumber: p.roomNumber,
          maxMarks: max,
          passMarks: Number(p.passMarks),
          students: size.get(p.classId) ?? 0,
          marksIn: marks.length,
          average: marks.length ? percentage(marks.reduce((a, b) => a + b, 0), max * marks.length) : null,
          passed: marks.filter((m) => m >= Number(p.passMarks)).length,
          canEnter: !mine || mine.has(`${p.classId}:${p.subjectId}`),
        };
      }),
      classes: classIds.map(([id, cls]) => {
        const totals = [...perStudent.values()].filter((t) => t.classId === id).map((t) => percentage(t.marks, t.max));
        return {
          id,
          name: cls.name,
          students: size.get(id) ?? 0,
          withMarks: totals.length,
          average: totals.length ? Math.round((totals.reduce((a, b) => a + b, 0) / totals.length) * 10) / 10 : null,
          grades: countGrades(totals.map(gradeFor)),
        };
      }),
    };
  }

  /** Each student of one class with their total in an exam. Teachers see the students they take. */
  static async getClassResults(schoolId: string, examId: string, classId: string, requester?: Requester) {
    const exam = await prisma.exam.findFirst({ where: { id: examId, schoolId } });
    if (!exam) throw AppError.notFound('Exam not found');
    await assertTeaches(schoolId, requester, { classId });
    const taught = await taughtClassesFilter(schoolId, requester);
    const places = await prisma.enrollment.findMany({
      where: { schoolId, classId, academicYearId: exam.academicYearId, status: 'ACTIVE', ...taught },
      select: {
        rollNumber: true,
        section: { select: { name: true } },
        student: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            examResults: {
              where: { examSubject: { examId, classId } },
              select: { marksObtained: true, examSubject: { select: { maxMarks: true, passMarks: true } } },
            },
          },
        },
      },
    });
    return places
      .map(({ student, rollNumber, section }) => {
        const results = student.examResults;
        const total = percentage(
          results.reduce((sum, r) => sum + Number(r.marksObtained), 0),
          results.reduce((sum, r) => sum + Number(r.examSubject.maxMarks), 0),
        );
        return {
          id: student.id,
          name: fullName(student),
          rollNumber,
          section: section.name,
          papers: results.length,
          percentage: results.length ? total : null,
          grade: results.length ? gradeFor(total) : null,
          belowPass: results.filter((r) => r.marksObtained.lessThan(r.examSubject.passMarks)).length,
        };
      })
      .sort((a, b) => (b.percentage ?? -1) - (a.percentage ?? -1) || a.name.localeCompare(b.name));
  }

  /** The class list of one paper with the marks entered so far. */
  static async getMarkSheet(schoolId: string, paperId: string, requester?: Requester) {
    const paper = await prisma.examSubject.findFirst({
      where: { id: paperId, exam: { schoolId } },
      include: { exam: true },
    });
    if (!paper) throw AppError.notFound('Exam subject not found');
    await assertTeaches(schoolId, requester, { classId: paper.classId, subjectId: paper.subjectId });
    const taught = await taughtClassesFilter(schoolId, requester);

    const places = await prisma.enrollment.findMany({
      where: { schoolId, classId: paper.classId, academicYearId: paper.exam.academicYearId, status: 'ACTIVE', ...taught },
      select: {
        rollNumber: true,
        section: { select: { name: true } },
        student: {
          select: { id: true, firstName: true, lastName: true, examResults: { where: { examSubjectId: paperId } } },
        },
      },
    });
    return {
      paperId,
      maxMarks: Number(paper.maxMarks),
      passMarks: Number(paper.passMarks),
      students: places
        .map(({ student, rollNumber, section }) => ({
          id: student.id,
          name: fullName(student),
          rollNumber,
          section: section.name,
          marksObtained: student.examResults[0] ? Number(student.examResults[0].marksObtained) : null,
        }))
        .sort(
          (a, b) =>
            a.section.localeCompare(b.section) ||
            (Number(a.rollNumber) || 999) - (Number(b.rollNumber) || 999) ||
            a.name.localeCompare(b.name),
        ),
    };
  }
}

/** `classId:subjectId` of everything a teacher takes, the same places `assertTeaches` allows. */
const taughtPapers = async (schoolId: string, requester: Requester) => {
  const teacher = await prisma.teacher.findFirst({
    where: { schoolId, userId: requester.userId },
    select: {
      classSubjects: { where: { schoolId }, select: { classId: true, subjectId: true } },
      timetables: {
        where: { schoolId, academicYear: { isCurrent: true } },
        select: { classId: true, subjectId: true },
        distinct: ['classId', 'subjectId'],
      },
    },
  });
  return new Set([...(teacher?.classSubjects ?? []), ...(teacher?.timetables ?? [])].map((t) => `${t.classId}:${t.subjectId}`));
};
