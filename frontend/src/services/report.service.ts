/**
 * @file report.service.ts
 * @description Frontend API service for institutional attendance and fee reports.
 * `schoolId` is only needed (and only honoured) for a Super Admin viewing a specific tenant.
 */

import { api } from '../lib/api';

export interface AttendanceReportStudent {
  id: string;
  admissionNo: string;
  name: string;
  section: string;
  rollNumber: string | null;
  totalDays: number;
  /** In school, late or on time. */
  presentDays: number;
  lateDays: number;
  halfDays: number;
  absentDays: number;
  /** Null when nothing was recorded. */
  percentage: number | null;
}

/** GET /reports/attendance */
export interface AttendanceReportData {
  dateRange: { startDate: string; endDate: string };
  classId: string;
  overallAttendanceRate: number | null;
  days: { date: string; rate: number; absent: number }[];
  /** Every class over the same days. */
  classes: { id: string; name: string; rate: number | null }[];
  studentsCount: number;
  students: AttendanceReportStudent[];
}

interface FeeFigures {
  invoicesCount: number;
  totalBilled: number;
  totalCollected: number;
  totalPending: number;
  collectionPercentage: number;
}

export interface FeeStructureSummary extends FeeFigures {
  id: string;
  name: string;
  class: string;
}

/** GET /reports/fees */
export interface FeeReportData {
  totals: FeeFigures & { overdue: number; overdueInvoices: number; notYetDue: number };
  feeStructures: FeeStructureSummary[];
}

export interface AttendanceReportParams {
  classId: string;
  sectionId?: string;
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  schoolId?: string;
}

const withoutEmpty = (params: Record<string, string | undefined>) =>
  Object.fromEntries(Object.entries(params).filter(([, v]) => v));

export const reportService = {
  async getAttendanceReport(params: AttendanceReportParams): Promise<AttendanceReportData> {
    const response = await api.get<{ data: AttendanceReportData }>('/reports/attendance', {
      params: withoutEmpty({ ...params }),
    });
    return response.data.data;
  },

  async getFeeReport(params: { academicYearId?: string; schoolId?: string } = {}): Promise<FeeReportData> {
    const response = await api.get<{ data: FeeReportData }>('/reports/fees', { params: withoutEmpty(params) });
    return response.data.data;
  },
};
