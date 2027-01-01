import { sumMoney } from '../../utils/money.js';
import { attendanceDays, attendanceRate } from '../../utils/attendance.js';
import { todayInIndia } from '../../utils/dates.js';
import { AudienceType, ExamStatus } from '@prisma/client';
import { prisma } from '../../db/prisma.js';
import { AppError } from '../../utils/apiError.js';

export class ParentService {
  /**
   * Returns students linked to the authenticated parent
   * within the current school.
   */
  static async getChildren(schoolId: string, userId: string) {
    const parent = await prisma.parent.findFirst({
      where: {
        userId,
        schoolId,
      },
      select: {
        id: true,
        students: {
          where: { schoolId },
          select: {
            id: true,
            admissionNo: true,
            firstName: true,
            lastName: true,
            dateOfBirth: true,
            status: true,
            enrollments: {
              where: { status: 'ACTIVE' },
              orderBy: { enrollmentDate: 'desc' },
              take: 1,
              select: {
                classId: true,
                sectionId: true,
                class: { select: { id: true, name: true } },
                section: { select: { name: true } },
              },
            },
          },
          orderBy: { firstName: 'asc' },
        },
      },
    });

    if (!parent) {
      throw AppError.notFound('Parent profile not found');
    }

    return parent.students.map(({ enrollments, ...child }) => ({ ...child, enrollment: enrollments[0] ?? null }));
  }

  /**
   * Verifies that the student belongs to this parent and school.
   */
  private static async getAuthorizedStudent(
    schoolId: string,
    userId: string,
    studentId: string,
  ) {
    const student = await prisma.student.findFirst({
      where: {
        id: studentId,
        schoolId,
        parent: {
          is: {
            userId,
            schoolId,
          },
        },
      },
      select: {
        id: true,
        firstName: true,
        lastName: true,
      },
    });

    if (!student) {
      throw AppError.forbidden(
        'You do not have access to this student',
      );
    }

    return student;
  }

  /**
   * Returns invoices and payment receipts for a linked child.
   */
  static async getFees(
    schoolId: string,
    userId: string,
    studentId: string,
  ) {
    await this.getAuthorizedStudent(schoolId, userId, studentId);

    const invoices = await prisma.feeInvoice.findMany({
      where: {
        schoolId,
        studentId,
      },
      include: {
        feeStructure: {
          select: {
            name: true,
            items: {
              select: {
                name: true,
                amount: true,
              },
            },
          },
        },
        payments: {
          where: { schoolId },
          select: {
            id: true,
            receiptNumber: true,
            amount: true,
            paymentMethod: true,
            transactionRef: true,
            paidAt: true,
          },
          orderBy: { paidAt: 'desc' },
        },
      },
      orderBy: { dueDate: 'desc' },
      take: 100,
    });

    const outstandingDues = sumMoney(invoices.map((i) => i.balanceAmount)).toNumber();

    return {
      studentId,
      outstandingDues,
      invoices: invoices.map((invoice) => ({
        id: invoice.id,
        invoiceNumber: invoice.invoiceNumber,
        feeType: invoice.feeStructure?.name ?? 'General Fee',
        totalAmount: Number(invoice.totalAmount),
        discountAmount: Number(invoice.discountAmount),
        paidAmount: Number(invoice.paidAmount),
        balanceAmount: Number(invoice.balanceAmount),
        dueDate: invoice.dueDate,
        status: invoice.status,
        items: (invoice.feeStructure?.items ?? []).map((item) => ({
          name: item.name,
          amount: Number(item.amount),
        })),
        receipts: invoice.payments.map((payment) => ({
          id: payment.id,
          receiptNumber: payment.receiptNumber,
          amount: Number(payment.amount),
          paymentMethod: payment.paymentMethod,
          transactionRef: payment.transactionRef,
          paidAt: payment.paidAt,
        })),
      })),
    };
  }

  /**
   * Builds the dashboard for a student linked to this parent.
   */
  static async getDashboard(
    schoolId: string,
    userId: string,
    studentId: string,
  ) {
    const student = await this.getAuthorizedStudent(
      schoolId,
      userId,
      studentId,
    );

    const today = todayInIndia();

    // Find the student's current class and section.
    const enrollment = await prisma.enrollment.findFirst({
      where: {
        schoolId,
        studentId,
        status: 'ACTIVE',
      },
      orderBy: {
        enrollmentDate: 'desc',
      },
      select: {
        classId: true,
        sectionId: true,
        class: { select: { name: true } },
        section: { select: { name: true } },
      },
    });

    // Today's attendance.
    const todayRecord = await prisma.attendanceRecord.findFirst({
      where: {
        studentId,
        attendance: {
          is: {
            schoolId,
            date: today,
          },
        },
      },
      select: {
        status: true,
        reason: true,
      },
    });

    const statuses = await prisma.attendanceRecord.groupBy({
      by: ['status'],
      where: { studentId, attendance: { schoolId, academicYear: { isCurrent: true } } },
      _count: { _all: true },
    });
    const counts = statuses.map((s) => ({ status: s.status, count: s._count._all }));
    const { days, attended } = attendanceDays(counts);
    const rate = attendanceRate(counts);

    // Outstanding fee invoices.
    const invoices = await prisma.feeInvoice.findMany({
      where: {
        schoolId,
        studentId,
        balanceAmount: { gt: 0 },
      },
      select: {
        id: true,
        invoiceNumber: true,
        balanceAmount: true,
        dueDate: true,
        status: true,
      },
      orderBy: { dueDate: 'asc' },
      take: 100,
    });

    const outstandingDues = sumMoney(invoices.map((i) => i.balanceAmount)).toNumber();

    // Upcoming exams for the student's current class.
    const upcomingExams = enrollment
      ? await prisma.examSubject.findMany({
          where: {
            classId: enrollment.classId,
            examDate: { gte: today },
            exam: { schoolId },
          },
          select: {
            id: true,
            examDate: true,
            startTime: true,
            endTime: true,
            roomNumber: true,
            subject: { select: { name: true } },
            exam: {
              select: {
                name: true,
                term: true,
              },
            },
          },
          orderBy: { examDate: 'asc' },
          take: 5,
        })
      : [];

    // Results the school has published. Newest exam first.
    const latestResults = await prisma.examResult.findMany({
      where: {
        studentId,
        examSubject: {
          is: {
            exam: { is: { schoolId, status: ExamStatus.PUBLISHED } },
          },
        },
      },
      select: {
        id: true,
        marksObtained: true,
        grade: true,
        remarks: true,
        examSubject: {
          select: {
            maxMarks: true,
            subject: { select: { name: true } },
            exam: {
              select: {
                name: true,
                term: true,
              },
            },
          },
        },
      },
      orderBy: [{ examSubject: { exam: { startDate: 'desc' } } }, { examSubject: { subject: { name: 'asc' } } }],
      take: 12,
    });

    // Recent published circulars for the school and child's class.
    const circulars = await prisma.announcement.findMany({
      where: {
        schoolId,
        isPublished: true,
        targetAudience: { in: [AudienceType.ALL, AudienceType.PARENTS, AudienceType.CLASS] },
        OR: [
          { targetClassId: null },
          ...(enrollment ? [{ targetClassId: enrollment.classId }] : []),
        ],
      },
      select: {
        id: true,
        title: true,
        content: true,
        priority: true,
        createdAt: true,
      },
      orderBy: { createdAt: 'desc' },
      take: 5,
    });

    // Homework from the last week onwards, so missed work still shows.
    const weekAgo = new Date(today);
    weekAgo.setUTCDate(weekAgo.getUTCDate() - 7);
    const assignments = enrollment
      ? await prisma.assignment.findMany({
          where: {
            schoolId,
            classId: enrollment.classId,
            sectionId: enrollment.sectionId,
            status: 'PUBLISHED',
            dueDate: { gte: weekAgo },
          },
          select: {
            id: true,
            title: true,
            dueDate: true,
            subject: { select: { name: true } },
            submissions: {
              where: { studentId },
              select: {
                status: true,
                submittedAt: true,
              },
              take: 1,
            },
          },
          orderBy: { dueDate: 'asc' },
          take: 8,
        })
      : [];

    const resultPercentage = latestResults.map((result) => {
      const maximum = Number(result.examSubject.maxMarks);
      const obtained = Number(result.marksObtained);

      return {
        ...result,
        marksObtained: obtained,
        maxMarks: maximum,
        percentage:
          maximum > 0
            ? Math.round((obtained / maximum) * 1000) / 10
            : null,
      };
    });

    return {
      student,
      enrollment,
      attendance: {
        todayStatus: todayRecord?.status ?? null,
        todayReason: todayRecord?.reason ?? null,
        presentDays: attended,
        totalDays: days,
        percentage: rate,
        meets75PercentThreshold: rate === null ? null : rate >= 75,
      },
      fees: {
        outstandingDues,
        unpaidInvoiceCount: invoices.length,
        invoices,
      },
      upcomingExams,
      latestResults: resultPercentage,
      circulars,
      assignments: assignments.map((assignment) => ({
        id: assignment.id,
        title: assignment.title,
        dueDate: assignment.dueDate,
        subject: assignment.subject.name,
        submissionStatus:
          assignment.submissions[0]?.status ?? 'NOT_SUBMITTED',
        submittedAt: assignment.submissions[0]?.submittedAt ?? null,
      })),
    };
  }
}