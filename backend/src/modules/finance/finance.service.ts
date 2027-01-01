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
} from './finance.schema.js';
import { PaginationParams } from '../../utils/pagination.js';
import { InvoiceStatus, Prisma } from '@prisma/client';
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
   * List invoices with filters and search
   */
  static async listInvoices(
    schoolId: string,
    params: PaginationParams,
    filters: {
      studentId?: string;
      status?: InvoiceStatus;
      search?: string;
      academicYearId?: string;
    },
    requester?: Requester
  ) {
    const where: Prisma.FeeInvoiceWhereInput = { schoolId };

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

    if (filters.search) {
      where.OR = [
        { invoiceNumber: { contains: filters.search, mode: 'insensitive' } },
        { student: { firstName: { contains: filters.search, mode: 'insensitive' } } },
        { student: { lastName: { contains: filters.search, mode: 'insensitive' } } },
        { student: { admissionNo: { contains: filters.search, mode: 'insensitive' } } },
      ];
    }

    const [total, invoices] = await Promise.all([
      prisma.feeInvoice.count({ where }),
      prisma.feeInvoice.findMany({
        where,
        skip: params.skip,
        take: params.take,
        orderBy: { createdAt: 'desc' },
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
          feeStructure: { select: { id: true, name: true } },
          academicYear: { select: { id: true, name: true } },
        },
      }),
    ]);

    const formatted = invoices.map((inv) => {
      const en = inv.student.enrollments[0];
      return {
        id: inv.id,
        invoiceNumber: inv.invoiceNumber,
        studentId: inv.student.id,
        studentName: `${inv.student.firstName} ${inv.student.lastName}`,
        admissionNo: inv.student.admissionNo,
        class: en?.class?.name || '-',
        section: en?.section?.name || '-',
        feeType: inv.feeStructure?.name || 'General Fee',
        totalAmount: Number(inv.totalAmount),
        paidAmount: Number(inv.paidAmount),
        balanceAmount: Number(inv.balanceAmount),
        dueDate: inv.dueDate,
        status: inv.status,
        createdAt: inv.createdAt,
      };
    });

    return { total, invoices: formatted };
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
