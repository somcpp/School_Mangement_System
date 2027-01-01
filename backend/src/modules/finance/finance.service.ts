/**
 * @file finance.service.ts
 * @description School Finance domain service handling fee structures, invoices and totals. Payments are in payments.service.ts.
 * Uses strict transactions to guarantee financial ledger integrity.
 */

import { prisma } from '../../db/prisma.js';
import { AppError } from '../../utils/apiError.js';
import {
  CreateFeeStructureInput,
  GenerateInvoicesInput,
  InvoiceFilters,
} from './finance.schema.js';
import { PaginationParams } from '../../utils/pagination.js';
import { InvoiceStatus, Prisma } from '@prisma/client';
import { todayInIndia } from '../../utils/dates.js';
import { percentOf, sumMoney } from '../../utils/money.js';
import { takeNumbers } from '../../utils/numbering.js';
import { assertInSchool } from '../../utils/school-refs.js';
import { getAccessibleStudentIds, type Requester } from '../students/student-access.js';

export class FinanceService {
  /**
   * Create a new fee structure with itemized breakdown
   */
  static async createFeeStructure(schoolId: string, input: CreateFeeStructureInput) {
    await assertInSchool(schoolId, { academicYearId: input.academicYearId, classId: input.classId });
    const totalAmount = sumMoney(input.items.map((item) => item.amount));

    return prisma.feeStructure.create({
      data: {
        schoolId,
        academicYearId: input.academicYearId,
        classId: input.classId,
        name: input.name,
        frequency: input.frequency,
        dueDate: input.dueDate ? new Date(input.dueDate) : null,
        totalAmount,
        items: {
          create: input.items.map((it) => ({
            name: it.name,
            amount: it.amount,
          })),
        },
      },
      include: {
        items: true,
        class: { select: { name: true } },
        academicYear: { select: { name: true } },
      },
    });
  }

  /**
   * List fee structures for the school
   */
  static async listFeeStructures(schoolId: string, academicYearId?: string) {
    return prisma.feeStructure.findMany({
      where: {
        schoolId,
        ...(academicYearId && { academicYearId }),
      },
      include: {
        items: true,
        class: { select: { id: true, name: true } },
        academicYear: { select: { id: true, name: true } },
        _count: { select: { invoices: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  /**
   * Bulk generate fee invoices for all active students in a class/section
   */
  static async generateInvoices(
    schoolId: string,
    input: GenerateInvoicesInput,
    actorUserId: string
  ) {
    return prisma.$transaction(async (tx) => {
      // Locked, so pressing the button twice cannot bill the same students twice.
      await tx.$queryRaw`SELECT "id" FROM "FeeStructure" WHERE "id" = ${input.feeStructureId} AND "schoolId" = ${schoolId} FOR UPDATE`;
      const feeStructure = await tx.feeStructure.findFirst({
        where: { id: input.feeStructureId, schoolId },
      });
      if (!feeStructure) throw AppError.notFound('Fee structure not found');
      if (feeStructure.classId !== input.classId || feeStructure.academicYearId !== input.academicYearId) {
        throw AppError.badRequest('This fee is for a different class or school year');
      }

      const enrollments = await tx.enrollment.findMany({
        where: {
          schoolId,
          academicYearId: input.academicYearId,
          classId: input.classId,
          ...(input.sectionId && { sectionId: input.sectionId }),
          status: 'ACTIVE',
        },
        select: { studentId: true },
      });
      if (enrollments.length === 0) {
        throw AppError.badRequest('No active students found matching the selected class/section');
      }

      const billed = await tx.feeInvoice.findMany({
        where: {
          schoolId,
          feeStructureId: feeStructure.id,
          studentId: { in: enrollments.map((e) => e.studentId) },
        },
        select: { studentId: true },
      });
      const alreadyBilled = new Set(billed.map((b) => b.studentId));
      const toBill = enrollments.filter((e) => !alreadyBilled.has(e.studentId));

      if (toBill.length > 0) {
        const numbers = await takeNumbers(tx, schoolId, 'INV', toBill.length);
        await tx.feeInvoice.createMany({
          data: toBill.map((e, i) => ({
            schoolId,
            studentId: e.studentId,
            feeStructureId: feeStructure.id,
            academicYearId: feeStructure.academicYearId,
            invoiceNumber: numbers[i],
            totalAmount: feeStructure.totalAmount,
            balanceAmount: feeStructure.totalAmount,
            dueDate: new Date(input.dueDate),
            status: InvoiceStatus.PENDING,
          })),
        });
      }

      await tx.auditLog.create({
        data: {
          schoolId,
          userId: actorUserId,
          action: 'FEE_INVOICES_GENERATED',
          entity: 'FeeInvoice',
          details: {
            feeStructureId: input.feeStructureId,
            generatedCount: toBill.length,
          },
        },
      });

      return { generatedCount: toBill.length, totalTargeted: enrollments.length };
    });
  }

  /**
   * List invoices with filters and search. A family also gets what each one covers and its receipts.
   */
  static async listInvoices(
    schoolId: string,
    params: PaginationParams,
    filters: InvoiceFilters,
    requester?: Requester
  ) {
    const where: Prisma.FeeInvoiceWhereInput = { schoolId };
    const today = todayInIndia();

    // Students see only their own invoices, parents only their children's
    const visibleStudentIds = await getAccessibleStudentIds(schoolId, requester);
    if (visibleStudentIds) {
      if (filters.studentId && !visibleStudentIds.includes(filters.studentId)) {
        return { total: 0, invoices: [] };
      }
      where.studentId = filters.studentId ?? { in: visibleStudentIds };
    } else if (filters.studentId) {
      where.studentId = filters.studentId;
    }
    if (filters.status) where.status = filters.status;
    if (filters.academicYearId) where.academicYearId = filters.academicYearId;

    const and: Prisma.FeeInvoiceWhereInput[] = [];
    if (filters.state === 'PAID') and.push({ status: InvoiceStatus.PAID });
    if (filters.state === 'OVERDUE') and.push(FinanceService.overdue(today));
    if (filters.state === 'OPEN') {
      and.push({ status: { not: InvoiceStatus.VOID }, balanceAmount: { gt: 0 }, dueDate: { gte: today } });
    }

    // Every word has to match something, so a full name works as well as half of one
    for (const word of filters.search?.trim().split(/\s+/).filter(Boolean).slice(0, 5) ?? []) {
      const has = { contains: word, mode: 'insensitive' } as const;
      and.push({
        OR: [
          { invoiceNumber: has },
          { student: { firstName: has } },
          { student: { lastName: has } },
          { student: { admissionNo: has } },
        ],
      });
    }
    if (and.length > 0) where.AND = and;

    const [total, invoices] = await Promise.all([
      prisma.feeInvoice.count({ where }),
      prisma.feeInvoice.findMany({
        where,
        skip: params.skip,
        take: params.take,
        orderBy: [{ dueDate: filters.state === 'OVERDUE' ? 'asc' : 'desc' }, { invoiceNumber: 'asc' }],
        include: {
          student: {
            select: {
              id: true,
              admissionNo: true,
              firstName: true,
              lastName: true,
              enrollments: {
                where: { status: 'ACTIVE' },
                take: 1,
                include: { class: true, section: true },
              },
            },
          },
          feeStructure: { select: { id: true, name: true, items: { select: { name: true, amount: true } } } },
          academicYear: { select: { id: true, name: true } },
          payments: {
            where: { schoolId },
            select: { id: true, receiptNumber: true, amount: true, paymentMethod: true, paidAt: true },
            orderBy: { paidAt: 'asc' },
          },
        },
      }),
    ]);

    const formatted = invoices.map((inv) => {
      const en = inv.student.enrollments[0];
      return {
        id: inv.id,
        invoiceNumber: inv.invoiceNumber,
        studentId: inv.student.id,
        studentName: `${inv.student.firstName} ${inv.student.lastName ?? ''}`.trim(),
        admissionNo: inv.student.admissionNo,
        class: en?.class?.name ?? null,
        section: en?.section?.name ?? null,
        feeType: inv.feeStructure?.name || 'General Fee',
        totalAmount: Number(inv.totalAmount),
        paidAmount: Number(inv.paidAmount),
        balanceAmount: Number(inv.balanceAmount),
        dueDate: inv.dueDate,
        status: inv.status,
        overdue: inv.status !== InvoiceStatus.VOID && inv.balanceAmount.greaterThan(0) && inv.dueDate < today,
        createdAt: inv.createdAt,
        items: (inv.feeStructure?.items ?? []).map((item) => ({ name: item.name, amount: Number(item.amount) })),
        receipts: inv.payments.map((p) => ({ ...p, amount: Number(p.amount) })),
      };
    });

    return { total, invoices: formatted };
  }

  /** Past its date in India with money still to pay. Worked out on read, so it is never a day behind. */
  private static overdue(today: Date): Prisma.FeeInvoiceWhereInput {
    return { status: { not: InvoiceStatus.VOID }, balanceAmount: { gt: 0 }, dueDate: { lt: today } };
  }

  /**
   * Money collected, not due yet and overdue, for the whole school and for each class
   */
  static async getFeeOverview(schoolId: string, academicYearId?: string) {
    const year = { schoolId, ...(academicYearId && { academicYearId }) };
    const late = FinanceService.overdue(todayInIndia());

    const [all, overdue, overdueStudents, plans] = await Promise.all([
      prisma.feeInvoice.groupBy({
        by: ['feeStructureId'],
        where: { ...year, status: { not: InvoiceStatus.VOID } },
        _count: { _all: true },
        _sum: { totalAmount: true, paidAmount: true, balanceAmount: true },
      }),
      prisma.feeInvoice.groupBy({
        by: ['feeStructureId'],
        where: { ...year, ...late },
        _count: { _all: true },
        _sum: { balanceAmount: true },
      }),
      prisma.feeInvoice.groupBy({ by: ['studentId'], where: { ...year, ...late } }),
      prisma.feeStructure.findMany({
        where: year,
        select: { id: true, class: { select: { id: true, name: true, numericOrder: true } } },
      }),
    ]);

    const add = (groups: { _sum: object }[], field: string) =>
      sumMoney(groups.map((g) => (g._sum as Record<string, Prisma.Decimal | null>)[field] ?? 0));
    const totals = (mine: typeof all, mineLate: typeof overdue) => {
      const billed = add(mine, 'totalAmount');
      const collected = add(mine, 'paidAmount');
      const balance = add(mine, 'balanceAmount');
      const lateBalance = add(mineLate, 'balanceAmount');
      return {
        billed: billed.toNumber(),
        collected: collected.toNumber(),
        notDue: balance.minus(lateBalance).toNumber(),
        overdue: lateBalance.toNumber(),
        overdueInvoices: mineLate.reduce((n, g) => n + g._count._all, 0),
        percent: percentOf(collected, billed),
      };
    };

    const classes = [...new Map(plans.map((p) => [p.class.id, p.class])).values()].sort(
      (a, b) => a.numericOrder - b.numericOrder
    );
    const classOf = new Map(plans.map((p) => [p.id, p.class.id]));
    const inClass = (classId: string) => (g: { feeStructureId: string | null }) =>
      g.feeStructureId !== null && classOf.get(g.feeStructureId) === classId;

    return {
      ...totals(all, overdue),
      invoices: all.reduce((n, g) => n + g._count._all, 0),
      overdueStudents: overdueStudents.length,
      byClass: classes
        .map((c) => ({ classId: c.id, name: c.name, ...totals(all.filter(inClass(c.id)), overdue.filter(inClass(c.id))) }))
        .filter((c) => c.billed > 0),
    };
  }

  /**
   * Get aggregated school fee collection statistics for dashboards and reports
   */
  static async getFeeSummary(schoolId: string, academicYearId?: string) {
    const where: Prisma.FeeInvoiceWhereInput = {
      schoolId,
      status: { not: InvoiceStatus.VOID },
      ...(academicYearId && { academicYearId }),
    };

    const groups = await prisma.feeInvoice.groupBy({
      by: ['status'],
      where,
      _count: { _all: true },
      _sum: { totalAmount: true, paidAmount: true, balanceAmount: true },
    });
    const total = (field: 'totalAmount' | 'paidAmount' | 'balanceAmount') =>
      sumMoney(groups.map((g) => g._sum[field] ?? 0));
    const count = (statuses: InvoiceStatus[]) =>
      groups.filter((g) => statuses.includes(g.status)).reduce((n, g) => n + g._count._all, 0);

    const billed = total('totalAmount');
    const collected = total('paidAmount');

    return {
      totalInvoices: count(Object.values(InvoiceStatus)),
      totalBilled: billed.toNumber(),
      totalCollected: collected.toNumber(),
      totalPending: total('balanceAmount').toNumber(),
      collectionRate: percentOf(collected, billed),
      breakdown: {
        paidInvoices: count([InvoiceStatus.PAID]),
        partialInvoices: count([InvoiceStatus.PARTIAL]),
        pendingInvoices: count([InvoiceStatus.PENDING, InvoiceStatus.OVERDUE]),
      },
    };
  }
}
