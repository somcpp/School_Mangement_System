/**
 * @file students.service.ts
 * @description Student domain service handling student admission, multi-year enrollments, rich profile aggregations, and updates.
 */

import { prisma } from '../../db/prisma.js';
import { seesOnlyPublished } from '../examinations/exam-rules.js';
import { assertCanAccessStudent, type Requester } from './student-access.js';
import { attendanceOf, lowAttendance, type StudentAttendance } from './student-attendance.js';
import { assertInSchool } from '../../utils/school-refs.js';
import { endAllSessions } from '../auth/session.js';
import { taughtClassesFilter } from '../teachers/teacher-access.js';
import { AppError } from '../../utils/apiError.js';
import { hashPassword } from '../../utils/password.js';
import { CreateStudentInput, UpdateStudentInput } from './students.schema.js';
import { PaginationParams } from '../../utils/pagination.js';
import { Prisma, UserRole, UserStatus } from '@prisma/client';

const ORDERS: Record<'name' | 'newest', Prisma.StudentOrderByWithRelationInput[]> = {
  name: [{ firstName: 'asc' }, { lastName: 'asc' }, { id: 'asc' }],
  newest: [{ createdAt: 'desc' }, { id: 'asc' }],
};

export class StudentsService {
  /**
   * Admit a new student: creates student record, initial enrollment, and optional login account.
   */
  static async createStudent(schoolId: string, input: CreateStudentInput, actorUserId: string) {
    // 1. Check duplicate admission number within the school
    const existing = await prisma.student.findUnique({
      where: { schoolId_admissionNo: { schoolId, admissionNo: input.admissionNo } },
    });
    if (existing) {
      throw AppError.conflict(`Admission number "${input.admissionNo}" already exists in this school`);
    }

    // 2. Validate Class & Section exist in this tenant
    const section = await prisma.section.findFirst({
      where: { id: input.sectionId, classId: input.classId, schoolId },
    });
    if (!section) {
      throw AppError.badRequest('Selected class and section do not match or do not exist');
    }
    await assertInSchool(schoolId, { academicYearId: input.academicYearId, parentId: input.parentId });

    return prisma.$transaction(async (tx) => {
      let createdUserId: string | null = null;

      // Create login account if requested
      if (input.createLoginAccount && input.email && input.password) {
        const existingEmail = await tx.user.findUnique({
          where: { email: input.email.toLowerCase() },
        });
        if (existingEmail) {
          throw AppError.conflict(`Email "${input.email}" is already in use`);
        }

        const pwdHash = await hashPassword(input.password);
        const loginUser = await tx.user.create({
          data: {
            schoolId,
            name: `${input.firstName} ${input.lastName}`,
            email: input.email.toLowerCase(),
            passwordHash: pwdHash,
            role: UserRole.STUDENT,
            avatarUrl: input.avatarUrl || null,
          },
        });
        createdUserId = loginUser.id;
      }

      // Create Student profile
      const student = await tx.student.create({
        data: {
          schoolId,
          userId: createdUserId,
          parentId: input.parentId || null,
          admissionNo: input.admissionNo,
          firstName: input.firstName,
          lastName: input.lastName,
          dateOfBirth: new Date(input.dateOfBirth),
          gender: input.gender,
          bloodGroup: input.bloodGroup,
          emergencyContact: input.emergencyContact,
          address: input.address,
        },
      });

      // Create initial Enrollment
      await tx.enrollment.create({
        data: {
          schoolId,
          studentId: student.id,
          academicYearId: input.academicYearId,
          classId: input.classId,
          sectionId: input.sectionId,
          rollNumber: input.rollNumber || null,
          status: 'ACTIVE',
        },
      });

      // Audit Log
      await tx.auditLog.create({
        data: {
          schoolId,
          userId: actorUserId,
          action: 'STUDENT_ADMITTED',
          entity: 'Student',
          entityId: student.id,
          details: {
            admissionNo: student.admissionNo,
            name: `${student.firstName} ${student.lastName}`,
          },
        },
      });

      return student;
    });
  }

  /**
   * List students with filtering by class, section, academic year, status, and search string
   */
  static async listStudents(
    schoolId: string,
    params: PaginationParams,
    filters: {
      search?: string;
      classId?: string;
      sectionId?: string;
      academicYearId?: string;
      status?: UserStatus;
      /** Only students below the attendance that is needed. */
      low?: boolean;
      sort?: keyof typeof ORDERS;
    },
    requester?: Requester
  ) {
    // All of these must hold
    const every: Prisma.StudentWhereInput[] = [];
    const where: Prisma.StudentWhereInput = { schoolId, AND: every };

    if (filters.status) {
      where.status = filters.status;
    }

    // Every word must match somewhere, so "Aarav Sharma" finds the full name
    if (filters.search) {
      for (const word of filters.search.trim().split(/\s+/)) {
        every.push({
          OR: [
            { firstName: { contains: word, mode: 'insensitive' } },
            { lastName: { contains: word, mode: 'insensitive' } },
            { admissionNo: { contains: word, mode: 'insensitive' } },
          ],
        });
      }
    }

    // Filter by enrollment class/section/year if provided
    if (filters.classId || filters.sectionId || filters.academicYearId) {
      where.enrollments = {
        some: {
          ...(filters.classId && { classId: filters.classId }),
          ...(filters.sectionId && { sectionId: filters.sectionId }),
          ...(filters.academicYearId && { academicYearId: filters.academicYearId }),
          status: 'ACTIVE',
        },
      };
    }

    // Teachers see the students in their own classes, and no fee information
    const taught = await taughtClassesFilter(schoolId, requester);
    if (taught) every.push({ enrollments: { some: { status: 'ACTIVE', ...taught } } });
    const showFees = requester?.role !== UserRole.TEACHER;

    if (filters.low) every.push({ id: { in: (await lowAttendance({ ...where, AND: [...every] })).map((s) => s.id) } });

    const [total, students] = await Promise.all([
      prisma.student.count({ where }),
      prisma.student.findMany({
        where,
        skip: params.skip,
        take: params.take,
        orderBy: ORDERS[filters.sort ?? 'name'],
        include: {
          enrollments: {
            where: { status: 'ACTIVE' },
            take: 1,
            include: {
              class: { select: { id: true, name: true } },
              section: { select: { id: true, name: true } },
              academicYear: { select: { id: true, name: true } },
            },
          },
          parent: {
            select: { id: true, phone: true, user: { select: { name: true, email: true } } },
          },
          user: {
            select: { id: true, avatarUrl: true, email: true },
          },
        },
      }),
    ]);

    // Per-student attendance and outstanding fees for this page, in two batched queries (no N+1)
    const ids = students.map((s) => s.id);
    const [attendance, feeGroups] = ids.length
      ? await Promise.all([
          attendanceOf({ schoolId, id: { in: ids } }),
          prisma.feeInvoice.groupBy({
            by: ['studentId'],
            where: { schoolId, studentId: { in: ids }, status: { not: 'VOID' } },
            _sum: { balanceAmount: true },
          }),
        ])
      : [new Map<string, StudentAttendance>(), []];

    const feeBalanceByStudent = new Map(feeGroups.map((g) => [g.studentId, Number(g._sum.balanceAmount ?? 0)]));

    const formatted = students.map((s) => {
      const activeEnrollment = s.enrollments[0];
      const att = attendance.get(s.id);
      return {
        id: s.id,
        admissionNo: s.admissionNo,
        firstName: s.firstName,
        lastName: s.lastName,
        fullName: `${s.firstName} ${s.lastName}`,
        avatarUrl: s.user?.avatarUrl || null,
        gender: s.gender,
        dateOfBirth: s.dateOfBirth,
        status: s.status,
        class: activeEnrollment?.class?.name || 'Unassigned',
        classId: activeEnrollment?.class?.id || null,
        section: activeEnrollment?.section?.name || 'Unassigned',
        sectionId: activeEnrollment?.section?.id || null,
        rollNumber: activeEnrollment?.rollNumber || null,
        academicYear: activeEnrollment?.academicYear?.name || null,
        parentName: s.parent?.user?.name || null,
        parentPhone: s.parent?.phone || null,
        bloodGroup: s.bloodGroup ?? null,
        // null = no attendance recorded yet (not 100%)
        attendancePercentage: att?.rate ?? null,
        attendanceDays: att?.days ?? 0,
        feeBalance: showFees ? (feeBalanceByStudent.get(s.id) ?? 0) : null,
        createdAt: s.createdAt,
      };
    });

    return { total, students: formatted };
  }

  /**
   * Get rich detail of a single student (profile, stats, attendance %, fee balances, history)
   * Directly matches Frontend Wireframe Section 11!
   */
  static async getStudentById(schoolId: string, studentId: string, requester?: Requester) {
    await assertCanAccessStudent(schoolId, requester, studentId);
    const student = await prisma.student.findFirst({
      where: { id: studentId, schoolId },
      include: {
        parent: {
          include: {
            user: { select: { name: true, email: true, phone: true } },
          },
        },
        user: { select: { avatarUrl: true } },
        enrollments: {
          orderBy: { createdAt: 'desc' },
          include: {
            academicYear: true,
            class: true,
            section: true,
          },
        },
        attendanceRecords: {
          take: 30,
          orderBy: { attendance: { date: 'desc' } },
          include: {
            attendance: { select: { date: true } },
          },
        },
        feeInvoices: {
          orderBy: { createdAt: 'desc' },
          take: 10,
          include: {
            payments: true,
          },
        },
        examResults: {
          // Families see results once the school publishes them.
          where: seesOnlyPublished(requester) ? { examSubject: { exam: { status: 'PUBLISHED' } } } : {},
          take: 40,
          orderBy: { examSubject: { exam: { startDate: 'desc' } } },
          include: {
            examSubject: {
              include: {
                exam: true,
                subject: true,
              },
            },
          },
        },
      },
    });

    if (!student) {
      throw AppError.notFound('Student not found');
    }

    const attendance = (await attendanceOf({ id: student.id, schoolId })).get(student.id);

    // Calculate Fee Balance Summary
    const showFees = requester?.role !== UserRole.TEACHER;
    const fees = showFees
      ? (
          await prisma.feeInvoice.aggregate({
            where: { schoolId, studentId, status: { not: 'VOID' } },
            _sum: { totalAmount: true, paidAmount: true, balanceAmount: true },
          })
        )._sum
      : null;

    return {
      student: {
        id: student.id,
        admissionNo: student.admissionNo,
        firstName: student.firstName,
        lastName: student.lastName,
        fullName: `${student.firstName} ${student.lastName}`,
        dateOfBirth: student.dateOfBirth,
        gender: student.gender,
        bloodGroup: student.bloodGroup,
        emergencyContact: student.emergencyContact,
        address: student.address,
        status: student.status,
        avatarUrl: student.user?.avatarUrl ?? null,
        parent: student.parent,
        activeEnrollment: student.enrollments.find((e) => e.status === 'ACTIVE') || null,
        enrollmentHistory: student.enrollments,
        recentAttendance: student.attendanceRecords,
        recentInvoices: showFees ? student.feeInvoices : [],
        recentResults: student.examResults,
      },
      stats: {
        // Null when nothing was recorded this year
        attendancePercentage: attendance?.rate ?? null,
        totalAttendanceDays: attendance?.days ?? 0,
        attendanceCounts: attendance?.counts ?? [],
        totalFees: fees && Number(fees.totalAmount ?? 0),
        paidFees: fees && Number(fees.paidAmount ?? 0),
        pendingFees: fees && Number(fees.balanceAmount ?? 0),
      },
    };
  }

  /**
   * Update student profile information
   */
  static async updateStudent(
    schoolId: string,
    studentId: string,
    input: UpdateStudentInput,
    actorUserId: string
  ) {
    const existing = await prisma.student.findFirst({
      where: { id: studentId, schoolId },
    });
    if (!existing) {
      throw AppError.notFound('Student not found');
    }

    await assertInSchool(schoolId, { parentId: input.parentId });

    const updated = await prisma.$transaction(async (tx) => {
      const student = await tx.student.update({
        where: { id: studentId, schoolId },
        data: {
          ...input,
          dateOfBirth: input.dateOfBirth ? new Date(input.dateOfBirth) : undefined,
        },
      });
      // The student and their sign-in are suspended and restored together
      if (input.status && existing.userId) {
        await tx.user.update({ where: { id: existing.userId, schoolId }, data: { status: input.status } });
      }
      await tx.auditLog.create({
        data: {
          schoolId,
          userId: actorUserId,
          action: 'STUDENT_UPDATED',
          entity: 'Student',
          entityId: studentId,
          details: input as Prisma.JsonObject,
        },
      });
      return student;
    });
    if (input.status && input.status !== 'ACTIVE' && existing.userId) await endAllSessions(existing.userId);

    return updated;
  }
}
