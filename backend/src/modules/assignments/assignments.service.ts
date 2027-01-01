/**
 * @file assignments.service.ts
 * @description Homework and Assignment domain service for creating tasks, collecting student submissions, and grading.
 */

import { prisma } from '../../db/prisma.js';
import { AppError } from '../../utils/apiError.js';
import {
  CreateAssignmentInput,
  SubmitAssignmentInput,
  GradeSubmissionInput,
} from './assignments.schema.js';
import { Prisma, UserRole } from '@prisma/client';
import { getFamilyPlaces, type Requester } from '../students/student-access.js';
import { assertTeaches, taughtClassesFilter } from '../teachers/teacher-access.js';
import { assertInSchool } from '../../utils/school-refs.js';

/** A date without a time means the end of that school day in India. */
const dueAt = (value: string) => new Date(value.length === 10 ? `${value}T23:59:00+05:30` : value);

/** For staff: how many pieces still wait for marks, and how many students are in each section. */
const withProgress = async <T extends { id: string; sectionId: string; academicYearId: string }>(
  schoolId: string,
  homework: T[]
) => {
  const [waiting, enrolled] = await Promise.all([
    prisma.assignmentSubmission.groupBy({
      by: ['assignmentId'],
      where: { assignmentId: { in: homework.map((h) => h.id) }, assignment: { schoolId }, status: { not: 'GRADED' } },
      _count: { _all: true },
    }),
    prisma.enrollment.groupBy({
      by: ['sectionId', 'academicYearId'],
      where: { schoolId, status: 'ACTIVE', sectionId: { in: homework.map((h) => h.sectionId) } },
      _count: { _all: true },
    }),
  ]);
  const toCheck = new Map(waiting.map((w) => [w.assignmentId, w._count._all]));
  const size = new Map(enrolled.map((e) => [`${e.sectionId}:${e.academicYearId}`, e._count._all]));
  return homework.map((h) => ({
    ...h,
    toCheck: toCheck.get(h.id) ?? 0,
    classSize: size.get(`${h.sectionId}:${h.academicYearId}`) ?? 0,
  }));
};

export class AssignmentsService {
  /**
   * Set homework. A teacher sets it for classes they take. When an admin sets it, it belongs to
   * the teacher who takes that subject.
   */
  static async createAssignment(schoolId: string, requester: Requester, input: CreateAssignmentInput) {
    const { classId, subjectId } = input;
    await assertInSchool(schoolId, {
      academicYearId: input.academicYearId,
      classId,
      sectionId: input.sectionId,
      subjectId,
    });

    const sectionId =
      input.sectionId ??
      (await prisma.section.findFirst({ where: { schoolId, classId }, orderBy: { name: 'asc' }, select: { id: true } }))?.id;
    if (!sectionId) throw AppError.badRequest('The selected class has no sections configured');
    await assertTeaches(schoolId, requester, { classId, sectionId, subjectId });

    const teacher = await prisma.teacher.findFirst({
      where:
        requester.role === UserRole.TEACHER
          ? { schoolId, userId: requester.userId }
          : { schoolId, classSubjects: { some: { schoolId, classId, subjectId } } },
      select: { id: true },
    });
    if (!teacher) throw AppError.badRequest('Choose a teacher for this subject in this class first');

    const academicYearId =
      input.academicYearId ??
      (await prisma.academicYear.findFirst({ where: { schoolId, isCurrent: true }, select: { id: true } }))?.id;
    if (!academicYearId) throw AppError.badRequest('No academic year configured for this school');

    return prisma.assignment.create({
      data: {
        schoolId,
        teacherId: teacher.id,
        academicYearId,
        classId: input.classId,
        sectionId,
        subjectId: input.subjectId,
        title: input.title,
        description: input.description,
        dueDate: dueAt(input.dueDate),
        maxMarks: input.maxMarks,
        attachmentUrl: input.attachmentUrl || null,
        status: 'PUBLISHED',
      },
      include: {
        class: { select: { name: true } },
        section: { select: { name: true } },
        subject: { select: { name: true } },
      },
    });
  }

  /**
   * List assignments with filtering (bounded).
   * Students and parents get homework for their own (or their children's) sections, with only
   * their own work. Teachers get the classes they take.
   */
  static async listAssignments(
    schoolId: string,
    filters: { classId?: string; sectionId?: string; subjectId?: string; studentId?: string },
    requester?: Requester
  ) {
    const where: Prisma.AssignmentWhereInput = { schoolId };
    const family = await getFamilyPlaces(schoolId, requester, filters.studentId);

    if (family) {
      const wanted = filters.sectionId
        ? family.sectionIds.filter((id) => id === filters.sectionId)
        : family.sectionIds;
      if (wanted.length === 0) return [];
      where.sectionId = { in: wanted };
    } else {
      if (filters.classId) where.classId = filters.classId;
      if (filters.sectionId) where.sectionId = filters.sectionId;
      const taught = await taughtClassesFilter(schoolId, requester);
      if (taught) where.AND = taught;
    }
    if (filters.subjectId) where.subjectId = filters.subjectId;

    const homework = await prisma.assignment.findMany({
      where,
      orderBy: { dueDate: 'desc' },
      take: 100,
      include: {
        class: { select: { id: true, name: true } },
        section: { select: { id: true, name: true } },
        subject: { select: { id: true, name: true, code: true } },
        teacher: { include: { user: { select: { name: true } } } },
        _count: { select: { submissions: true } },
        ...(family && { submissions: { where: { studentId: { in: family.studentIds } } } }),
      },
    });
    return family ? homework : withProgress(schoolId, homework);
  }

  /**
   * Get assignment detail with submission list. Staff also get the students still to hand it in.
   * Students/parents only receive their own (or their children's) submissions.
   */
  static async getAssignmentById(schoolId: string, assignmentId: string, requester?: Requester) {
    const family = await getFamilyPlaces(schoolId, requester);
    const taught = await taughtClassesFilter(schoolId, requester);

    const assignment = await prisma.assignment.findFirst({
      where: {
        id: assignmentId,
        schoolId,
        ...(family && { sectionId: { in: family.sectionIds } }),
        ...taught,
      },
      include: {
        class: true,
        section: true,
        subject: true,
        teacher: { include: { user: { select: { name: true, email: true } } } },
        submissions: {
          where: family ? { studentId: { in: family.studentIds } } : undefined,
          include: {
            student: {
              select: {
                id: true,
                admissionNo: true,
                firstName: true,
                lastName: true,
              },
            },
          },
          orderBy: { submittedAt: 'desc' },
          take: 200,
        },
      },
    });

    if (!assignment) throw AppError.notFound('Assignment not found');
    if (family) return assignment;

    const missing = await prisma.student.findMany({
      where: {
        schoolId,
        enrollments: {
          some: { status: 'ACTIVE', sectionId: assignment.sectionId, academicYearId: assignment.academicYearId },
        },
        submissions: { none: { assignmentId } },
      },
      select: { id: true, firstName: true, lastName: true },
      orderBy: { firstName: 'asc' },
      take: 200,
    });
    return { ...assignment, missing };
  }

  /**
   * Submit homework as a student
   */
  static async submitAssignment(
    schoolId: string,
    studentUserId: string,
    assignmentId: string,
    input: SubmitAssignmentInput
  ) {
    const student = await prisma.student.findFirst({
      where: { userId: studentUserId, schoolId },
      select: { id: true, enrollments: { where: { status: 'ACTIVE' }, select: { sectionId: true } } },
    });
    if (!student) throw AppError.forbidden('Only students can submit assignments');

    const assignment = await prisma.assignment.findFirst({
      where: { id: assignmentId, schoolId, sectionId: { in: student.enrollments.map((e) => e.sectionId) } },
      include: { submissions: { where: { studentId: student.id }, select: { status: true } } },
    });
    if (!assignment) throw AppError.notFound('Assignment not found');
    if (assignment.submissions[0]?.status === 'GRADED') {
      throw AppError.conflict('This homework has already been marked');
    }

    const isLate = new Date() > assignment.dueDate;

    return prisma.assignmentSubmission.upsert({
      where: {
        assignmentId_studentId: {
          assignmentId,
          studentId: student.id,
        },
      },
      create: {
        assignmentId,
        studentId: student.id,
        content: input.content || null,
        attachmentUrl: input.attachmentUrl || null,
        status: isLate ? 'LATE' : 'SUBMITTED',
      },
      update: {
        content: input.content || null,
        attachmentUrl: input.attachmentUrl || null,
        submittedAt: new Date(),
        status: isLate ? 'LATE' : 'SUBMITTED',
      },
    });
  }

  /**
   * Grade a student submission
   */
  static async gradeSubmission(
    schoolId: string,
    submissionId: string,
    input: GradeSubmissionInput,
    requester: Requester
  ) {
    const submission = await prisma.assignmentSubmission.findFirst({
      where: { id: submissionId, assignment: { schoolId } },
      include: { assignment: true },
    });
    if (!submission) throw AppError.notFound('Submission not found');

    const { classId, sectionId, subjectId } = submission.assignment;
    await assertTeaches(schoolId, requester, { classId, sectionId, subjectId });

    const maxMarks = Number(submission.assignment.maxMarks);
    if (input.marksObtained > maxMarks) {
      throw AppError.badRequest(
        `Marks obtained (${input.marksObtained}) cannot exceed max marks (${maxMarks})`
      );
    }

    return prisma.assignmentSubmission.update({
      where: { id: submissionId },
      data: {
        marksObtained: input.marksObtained,
        feedback: input.feedback || null,
        gradedAt: new Date(),
        status: 'GRADED',
      },
    });
  }
}
