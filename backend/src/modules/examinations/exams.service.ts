/**
 * @file exams.service.ts
 * @description Examination and Results domain service.
 * Creating exams, their date sheets, entering marks and publishing. Reading results is in
 * results.service.ts.
 */

import { prisma } from '../../db/prisma.js';
import type { Requester } from '../students/student-access.js';
import { assertTeaches } from '../teachers/teacher-access.js';
import { assertEnrolled, assertInSchool } from '../../utils/school-refs.js';
import { AppError } from '../../utils/apiError.js';
import { todayInIndia } from '../../utils/dates.js';
import { gradeFor, percentage, statusOf } from './exam-rules.js';
import {
  CreateExamInput,
  AddExamSubjectInput,
  SubmitExamMarksInput,
} from './exams.schema.js';
import { ExamStatus, UserRole } from '@prisma/client';

export class ExamsService {
  /**
   * Create new Examination term
   */
  static async createExam(schoolId: string, input: CreateExamInput) {
    await assertInSchool(schoolId, { academicYearId: input.academicYearId });
    return prisma.exam.create({
      data: {
        schoolId,
        academicYearId: input.academicYearId,
        name: input.name,
        term: input.term,
        startDate: new Date(input.startDate),
        endDate: new Date(input.endDate),
        status: ExamStatus.UPCOMING,
      },
      include: {
        academicYear: { select: { name: true } },
      },
    });
  }

  /**
   * List all exams in the school
   */
  static async listExams(schoolId: string, academicYearId?: string) {
    const exams = await prisma.exam.findMany({
      where: {
        schoolId,
        ...(academicYearId && { academicYearId }),
      },
      include: {
        academicYear: { select: { id: true, name: true } },
        _count: { select: { subjects: true } },
      },
      orderBy: { startDate: 'desc' },
    });
    return exams.map((exam) => ({ ...exam, status: statusOf(exam) }));
  }

  /**
   * Add a subject schedule under an exam
   */
  static async addExamSubject(
    schoolId: string,
    examId: string,
    input: AddExamSubjectInput
  ) {
    const exam = await prisma.exam.findFirst({ where: { id: examId, schoolId } });
    if (!exam) throw AppError.notFound('Exam not found');
    await assertInSchool(schoolId, { classId: input.classId, subjectId: input.subjectId });

    const day = new Date(input.examDate);
    if (day < exam.startDate || day > exam.endDate) {
      throw AppError.badRequest('The paper must be within the exam dates');
    }

    const existing = await prisma.examSubject.findUnique({
      where: {
        examId_classId_subjectId: {
          examId,
          classId: input.classId,
          subjectId: input.subjectId,
        },
      },
    });
    if (existing) {
      throw AppError.conflict('This subject is already scheduled for this class in this exam');
    }

    return prisma.examSubject.create({
      data: {
        examId,
        classId: input.classId,
        subjectId: input.subjectId,
        examDate: new Date(input.examDate),
        startTime: input.startTime,
        endTime: input.endTime,
        maxMarks: input.maxMarks,
        passMarks: input.passMarks,
        roomNumber: input.roomNumber,
      },
      include: {
        class: { select: { name: true } },
        subject: { select: { name: true, code: true } },
      },
    });
  }

  /**
   * Get complete exam details with all scheduled subjects
   */
  static async getExamDetails(schoolId: string, examId: string) {
    const exam = await prisma.exam.findFirst({
      where: { id: examId, schoolId },
      include: {
        academicYear: true,
        subjects: {
          include: {
            class: true,
            subject: true,
            _count: { select: { results: true } },
          },
          orderBy: { examDate: 'asc' },
        },
      },
    });

    if (!exam) throw AppError.notFound('Exam not found');
    return { ...exam, status: statusOf(exam) };
  }

  /**
   * Submit or update batch marks for students in an exam subject
   */
  static async submitMarks(
    schoolId: string,
    input: SubmitExamMarksInput,
    actorUserId: string,
    requester?: Requester
  ) {
    const examSubject = await prisma.examSubject.findUnique({
      where: { id: input.examSubjectId },
      include: { exam: true },
    });

    if (!examSubject || examSubject.exam.schoolId !== schoolId) {
      throw AppError.notFound('Exam subject not found');
    }

    const { classId, subjectId } = examSubject;
    await assertTeaches(schoolId, requester, { classId, subjectId });
    if (examSubject.examDate > todayInIndia()) throw AppError.badRequest('Marks can be entered from the day of the paper');
    if (requester?.role === UserRole.TEACHER && examSubject.exam.status === ExamStatus.PUBLISHED) {
      throw AppError.conflict('These results are published. Ask the school office to correct a mark');
    }
    await assertEnrolled(
      schoolId,
      { classId, academicYearId: examSubject.exam.academicYearId },
      input.marks.map((m) => m.studentId)
    );

    const maxMarks = Number(examSubject.maxMarks);

    return prisma.$transaction(async (tx) => {
      for (const entry of input.marks) {
        if (entry.marksObtained > maxMarks) {
          throw AppError.badRequest(
            `Marks obtained (${entry.marksObtained}) cannot exceed max marks (${maxMarks})`
          );
        }

        const grade = gradeFor(percentage(entry.marksObtained, maxMarks));

        await tx.examResult.upsert({
          where: {
            examSubjectId_studentId: {
              examSubjectId: input.examSubjectId,
              studentId: entry.studentId,
            },
          },
          create: {
            examSubjectId: input.examSubjectId,
            studentId: entry.studentId,
            marksObtained: entry.marksObtained,
            grade,
            remarks: entry.remarks || null,
          },
          update: {
            marksObtained: entry.marksObtained,
            grade,
            // Left alone when not sent, so correcting a mark keeps the remark.
            ...(entry.remarks !== undefined && { remarks: entry.remarks || null }),
          },
        });
      }

      await tx.auditLog.create({
        data: {
          schoolId,
          userId: actorUserId,
          action: 'EXAM_MARKS_SUBMITTED',
          entity: 'ExamSubject',
          entityId: input.examSubjectId,
          details: { studentCount: input.marks.length },
        },
      });

      return { success: true, count: input.marks.length };
    });
  }

  /** Show an exam's results to families, or take them back. */
  static async setPublished(schoolId: string, examId: string, published: boolean, actorUserId: string) {
    return prisma.$transaction(async (tx) => {
      const exam = await tx.exam.findFirst({ where: { id: examId, schoolId } });
      if (!exam) throw AppError.notFound('Exam not found');
      if (published) {
        if (exam.endDate >= todayInIndia()) throw AppError.badRequest('Results can be published after the last exam day');
        const marks = await tx.examResult.count({ where: { examSubject: { examId, exam: { schoolId } } } });
        if (!marks) throw AppError.badRequest('Enter marks before publishing the results');
      }
      const status = published ? ExamStatus.PUBLISHED : ExamStatus.COMPLETED;
      await tx.exam.updateMany({ where: { id: examId, schoolId }, data: { status } });
      await tx.auditLog.create({
        data: {
          schoolId,
          userId: actorUserId,
          action: published ? 'EXAM_RESULTS_PUBLISHED' : 'EXAM_RESULTS_WITHDRAWN',
          entity: 'Exam',
          entityId: examId,
        },
      });
      return { id: examId, status };
    });
  }
}
