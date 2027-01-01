/**
 * @file attendance.service.ts
 * @description API service for Class Attendance rosters, submit batch, and student history.
 */

import { api } from '../lib/api';
import type {
  AttendanceOverview,
  AttendanceSheetResponse,
  ClassDay,
  SubmitAttendanceInput,
  StudentAttendanceSummary,
} from '../types';

export const attendanceService = {
  /** Get attendance sheet for class, section, and date */
  getSheet: async (params: { date: string; classId: string; sectionId: string }): Promise<AttendanceSheetResponse> => {
    const res = await api.get('/attendance', { params });
    return res.data?.data;
  },

  /** Every class on one day. A teacher gets only the classes they take. */
  getOverview: async (date: string): Promise<AttendanceOverview> => {
    const res = await api.get('/attendance/overview', { params: { date } });
    return res.data.data;
  },

  /** One class, each school day this year. */
  getClassDays: async (sectionId: string): Promise<ClassDay[]> => {
    const res = await api.get(`/attendance/sections/${sectionId}/days`);
    return res.data.data;
  },

  /** Submit or update attendance records */
  submitAttendance: async (data: SubmitAttendanceInput): Promise<void> => {
    await api.post('/attendance', data);
  },

  /** Get individual student attendance history and percentage */
  getStudentAttendance: async (studentId: string, params?: { startDate?: string; endDate?: string }): Promise<StudentAttendanceSummary> => {
    const res = await api.get(`/attendance/student/${studentId}`, { params });
    return res.data?.data;
  },
};
