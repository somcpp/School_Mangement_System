/**
 * @file attendance.service.ts
 * @description Attendance domain service for taking daily attendance, managing class rosters, and calculating attendance summaries.
 */

import { prisma } from '../../db/prisma.js';
import { assertCanAccessStudent, type Requester } from '../students/student-access.js';
import { assertTeaches } from '../teachers/teacher-access.js';
import { assertEnrolled, assertInSchool } from '../../utils/school-refs.js';
import { AppError } from '../../utils/apiError.js';
import { SubmitAttendanceInput } from './attendance.schema.js';
import { attendanceDays, attendanceRate, type StatusCount } from '../../utils/attendance.js';
import { todayInIndia } from '../../utils/dates.js';
import { AttendanceStatus, Prisma } from '@prisma/client';

/** How often each status appears in a list of records. */
const countStatuses = (records: { status: AttendanceStatus }[]): StatusCount[] => {
  const counts = new Map<AttendanceStatus, number>();
  for (const { status } of records) counts.set(status, (counts.get(status) ?? 0) + 1);
  return [...counts].map(([status, count]) => ({ status, count }));
};

export class AttendanceService {
  /**
   * Get class attendance sheet for a given date.
   * Returns list of all enrolled students in the section with their marked status, or null for
   * anyone not marked yet.
   */
  static async getAttendanceSheet(
    schoolId: string,
    query: { date: string; classId: string; sectionId: string },
    requester?: Requester
  ) {
    await assertInSchool(schoolId, { classId: query.classId, sectionId: query.sectionId });
    await assertTeaches(schoolId, requester, query);
    const targetDate = new Date(query.date);

    // 1. Fetch active enrollments in this section
    const enrollments = await prisma.enrollment.findMany({
      where: {
        schoolId,
        classId: query.classId,
        sectionId: query.sectionId,
        status: 'ACTIVE',
      },
      include: {
        student: {
          select: {
            id: true,
            admissionNo: true,
            firstName: true,
            lastName: true,
            gender: true,
            status: true,
          },
        },
      },
    });

    // 2. Fetch existing attendance record for this date if already taken
    const existingAttendance = await prisma.attendance.findUnique({
      where: {
        sectionId_date: {
          sectionId: query.sectionId,
          date: targetDate,
        },
      },
      include: {
        records: true,
      },
    });

    const statusMap = new Map<string, { status: AttendanceStatus; reason?: string | null }>();
    if (existingAttendance) {
      existingAttendance.records.forEach((r) => {
        statusMap.set(r.studentId, { status: r.status, reason: r.reason });
      });
    }

    const roster = enrollments.map((en) => {
      const recorded = statusMap.get(en.student.id);
      return {
        studentId: en.student.id,
        admissionNo: en.student.admissionNo,
        name: `${en.student.firstName} ${en.student.lastName}`,
        rollNumber: en.rollNumber,
        status: recorded?.status ?? null,
        reason: recorded?.reason || null,
      };
    });
    // Roll numbers are saved as text, so 2 has to be put before 10 here
    roster.sort((a, b) => (a.rollNumber ?? '~').localeCompare(b.rollNumber ?? '~', 'en', { numeric: true }) || a.name.localeCompare(b.name));
    const counts = countStatuses(roster.flatMap((r) => (r.status ? [{ status: r.status }] : [])));
    const countOf = (status: AttendanceStatus) => counts.find((c) => c.status === status)?.count ?? 0;

    return {
      attendanceId: existingAttendance?.id || null,
      date: query.date,
      isMarked: !!existingAttendance,
      summary: {
        totalStudents: roster.length,
        present: countOf('PRESENT'),
        absent: countOf('ABSENT'),
        late: countOf('LATE'),
        percentage: attendanceRate(counts),
      },
      students: roster,
    };
  }

  /**
   * Submit or update batch attendance for a class section on a date.
   * Atomic operation using a database transaction.
   */
  static async submitAttendance(
    schoolId: string,
    input: SubmitAttendanceInput,
    actorUserId: string,
    requester?: Requester
  ) {
    const { academicYearId, classId, sectionId } = input;
    await assertInSchool(schoolId, { academicYearId, classId, sectionId });
    await assertTeaches(schoolId, requester, { classId, sectionId });
    await assertEnrolled(
      schoolId,
      { academicYearId, classId, sectionId },
      input.records.map((r) => r.studentId)
    );
    const targetDate = new Date(input.date);
    if (targetDate > todayInIndia()) throw AppError.badRequest('A register can only be taken for today or an earlier day');

    return prisma.$transaction(async (tx) => {
      // 1. Upsert the Attendance Header
      const attendance = await tx.attendance.upsert({
        where: {
          sectionId_date: {
            sectionId: input.sectionId,
            date: targetDate,
          },
        },
        create: {
          schoolId,
          academicYearId: input.academicYearId,
          classId: input.classId,
          sectionId: input.sectionId,
          date: targetDate,
          takenById: actorUserId,
          remarks: input.remarks || null,
        },
        update: {
          takenById: actorUserId,
          remarks: input.remarks || null,
        },
      });

      // 2. Replace the marks of the students sent, and leave anyone else as they were
      await tx.attendanceRecord.deleteMany({
        where: { attendanceId: attendance.id, studentId: { in: input.records.map((r) => r.studentId) } },
      });
      await tx.attendanceRecord.createMany({
        data: input.records.map((r) => ({
          attendanceId: attendance.id,
          studentId: r.studentId,
          status: r.status,
          reason: r.reason || null,
        })),
      });

      // 3. Create Audit Log
      await tx.auditLog.create({
        data: {
          schoolId,
          userId: actorUserId,
          action: 'ATTENDANCE_SUBMITTED',
          entity: 'Attendance',
          entityId: attendance.id,
          details: {
            date: input.date,
            classId: input.classId,
            sectionId: input.sectionId,
            count: input.records.length,
          },
        },
      });

      return attendance;
    });
  }

  /**
   * Get attendance records for a specific student across a date range
   */
  static async getStudentAttendance(
    schoolId: string,
    studentId: string,
    query: { startDate?: string; endDate?: string },
    requester?: Requester
  ) {
    await assertCanAccessStudent(schoolId, requester, studentId);
    const student = await prisma.student.findFirst({
      where: { id: studentId, schoolId },
    });
    if (!student) {
      throw AppError.notFound('Student not found');
    }

    // This school year unless a range is asked for
    const range = query.startDate || query.endDate;
    const whereClause: Prisma.AttendanceRecordWhereInput = {
      studentId,
      attendance: {
        schoolId,
        ...(range
          ? {
              date: {
                ...(query.startDate && { gte: new Date(query.startDate) }),
                ...(query.endDate && { lte: new Date(query.endDate) }),
              },
            }
          : { academicYear: { isCurrent: true } }),
      },
    };

    const records = await prisma.attendanceRecord.findMany({
      where: whereClause,
      orderBy: { attendance: { date: 'desc' } },
      include: {
        attendance: {
          select: { date: true, remarks: true },
        },
      },
    });

    const counts = countStatuses(records);
    const months = new Map<string, typeof records>();
    for (const record of records) {
      const month = record.attendance.date.toISOString().slice(0, 7);
      months.set(month, [...(months.get(month) ?? []), record]);
    }
    const { days, attended } = attendanceDays(counts);
    const countOf = (status: AttendanceStatus) => counts.find((c) => c.status === status)?.count ?? 0;

    return {
      studentId,
      summary: {
        /** Excused days are not school days. Late counts as in school, and half a day as half. */
        totalDays: days,
        presentDays: attended,
        absentDays: countOf('ABSENT'),
        lateDays: countOf('LATE'),
        percentage: attendanceRate(counts),
      },
      months: [...months].map(([month, list]) => ({ month, rate: attendanceRate(countStatuses(list)) })).reverse(),
      records: records.map((r) => ({
        id: r.id,
        date: r.attendance.date,
        status: r.status,
        reason: r.reason,
      })),
    };
  }
}
