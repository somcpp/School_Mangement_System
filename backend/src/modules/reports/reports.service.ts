/**
 * @file reports.service.ts
 * @description School reports: attendance of a class over some days, and fee collection.
 * Results come from the examinations module.
 */
import { type AttendanceStatus, InvoiceStatus } from '@prisma/client';
import { prisma } from '../../db/prisma.js';
import { attendanceRate, COUNTED, type StatusCount } from '../../utils/attendance.js';
import { todayInIndia } from '../../utils/dates.js';
import { percentOf, sumMoney } from '../../utils/money.js';
import { assertInSchool } from '../../utils/school-refs.js';

/** Put counted rows into lists by a key, ready for `attendanceRate`. */
const groupCounts = <T extends { status: AttendanceStatus; _count: number }>(rows: T[], keyOf: (row: T) => string) => {
  const groups = new Map<string, StatusCount[]>();
  for (const row of rows) {
    const list = groups.get(keyOf(row)) ?? [];
    list.push({ status: row.status, count: row._count });
    groups.set(keyOf(row), list);
  }
  return groups;
};
const countOf = (counts: StatusCount[], ...statuses: AttendanceStatus[]) =>
  counts.filter((c) => statuses.includes(c.status)).reduce((sum, c) => sum + c.count, 0);

export class ReportsService {
  /** One class (or section) over some days: each day, each student, and how the other classes did. */
  static async getAttendanceReport(
    schoolId: string,
    filters: { classId: string; sectionId?: string; startDate: string; endDate: string },
  ) {
    const { classId, sectionId } = filters;
    await assertInSchool(schoolId, { classId, sectionId });
    const date = { gte: new Date(filters.startDate), lte: new Date(filters.endDate) };
    const inClass = { schoolId, classId, ...(sectionId && { sectionId }) };

    const [registers, byRegister, byStudent, places, classes] = await Promise.all([
      prisma.attendance.findMany({
        where: { schoolId, date },
        select: { id: true, date: true, classId: true, sectionId: true },
        orderBy: { date: 'asc' },
      }),
      prisma.attendanceRecord.groupBy({
        by: ['attendanceId', 'status'],
        where: { attendance: { schoolId, date } },
        _count: true,
      }),
      prisma.attendanceRecord.groupBy({
        by: ['studentId', 'status'],
        where: { attendance: { ...inClass, date } },
        _count: true,
      }),
      prisma.enrollment.findMany({
        where: { ...inClass, status: 'ACTIVE', academicYear: { isCurrent: true } },
        select: {
          rollNumber: true,
          section: { select: { name: true } },
          student: { select: { id: true, admissionNo: true, firstName: true, lastName: true } },
        },
        orderBy: { student: { firstName: 'asc' } },
      }),
      prisma.class.findMany({ where: { schoolId }, select: { id: true, name: true }, orderBy: { numericOrder: 'asc' } }),
    ]);

    const register = new Map(registers.map((r) => [r.id, r]));
    const chosen = byRegister.filter((row) => {
      const r = register.get(row.attendanceId);
      return r?.classId === classId && (!sectionId || r.sectionId === sectionId);
    });
    const byClass = groupCounts(byRegister, (row) => register.get(row.attendanceId)?.classId ?? '');
    const ofStudent = groupCounts(byStudent, (row) => row.studentId);

    return {
      dateRange: { startDate: filters.startDate, endDate: filters.endDate },
      classId,
      overallAttendanceRate: attendanceRate(chosen.map((c) => ({ status: c.status, count: c._count }))),
      days: [...groupCounts(chosen, (row) => register.get(row.attendanceId)!.date.toISOString().slice(0, 10))]
        .map(([day, counts]) => ({ date: day, rate: attendanceRate(counts), absent: countOf(counts, 'ABSENT') }))
        .filter((day) => day.rate !== null)
        .sort((a, b) => a.date.localeCompare(b.date)),
      classes: classes.map((c) => ({ id: c.id, name: c.name, rate: attendanceRate(byClass.get(c.id) ?? []) })),
      studentsCount: places.length,
      students: places.map(({ student, rollNumber, section }) => {
        const counts = ofStudent.get(student.id) ?? [];
        return {
          id: student.id,
          admissionNo: student.admissionNo,
          name: `${student.firstName} ${student.lastName}`,
          section: section.name,
          rollNumber,
          totalDays: countOf(counts, ...COUNTED),
          presentDays: countOf(counts, 'PRESENT', 'LATE'),
          lateDays: countOf(counts, 'LATE'),
          halfDays: countOf(counts, 'HALF_DAY'),
          absentDays: countOf(counts, 'ABSENT'),
          percentage: attendanceRate(counts),
        };
      }),
    };
  }

  /** Collected and pending by fee structure, and the whole school's totals by what state bills are in. */
  static async getFeeReport(schoolId: string, academicYearId?: string) {
    const ofYear = { schoolId, ...(academicYearId && { academicYearId }) };
    const live = { ...ofYear, status: { not: InvoiceStatus.VOID } };
    const sums = { _sum: { totalAmount: true, paidAmount: true, balanceAmount: true }, _count: true } as const;

    const [structures, byStructure, [all], overdue] = await Promise.all([
      prisma.feeStructure.findMany({
        where: ofYear,
        select: { id: true, name: true, class: { select: { name: true, numericOrder: true } } },
        orderBy: [{ class: { numericOrder: 'asc' } }, { name: 'asc' }],
      }),
      prisma.feeInvoice.groupBy({ by: ['feeStructureId'], where: live, ...sums }),
      prisma.feeInvoice.groupBy({ by: ['schoolId'], where: live, ...sums }),
      prisma.feeInvoice.aggregate({
        where: { ...live, balanceAmount: { gt: 0 }, dueDate: { lt: todayInIndia() } },
        _sum: { balanceAmount: true },
        _count: true,
      }),
    ]);

    const report = (group?: (typeof byStructure)[number] | typeof all) => {
      const billed = sumMoney([group?._sum.totalAmount ?? 0]);
      const collected = sumMoney([group?._sum.paidAmount ?? 0]);
      return {
        invoicesCount: group?._count ?? 0,
        totalBilled: billed.toNumber(),
        totalCollected: collected.toNumber(),
        totalPending: sumMoney([group?._sum.balanceAmount ?? 0]).toNumber(),
        collectionPercentage: percentOf(collected, billed),
      };
    };
    const late = sumMoney([overdue._sum.balanceAmount ?? 0]);
    return {
      totals: {
        ...report(all),
        overdue: late.toNumber(),
        overdueInvoices: overdue._count,
        notYetDue: sumMoney([all?._sum.balanceAmount ?? 0]).minus(late).toNumber(),
      },
      feeStructures: structures.map((fs) => ({
        id: fs.id,
        name: fs.name,
        class: fs.class.name,
        ...report(byStructure.find((g) => g.feeStructureId === fs.id)),
      })),
    };
  }
}
