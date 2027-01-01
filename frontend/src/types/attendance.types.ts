/**
 * @file attendance.types.ts
 * @description Domain types for Class Attendance, Rosters, and Student Records.
 */

export type AttendanceStatus = 'PRESENT' | 'ABSENT' | 'LATE' | 'HALF_DAY' | 'EXCUSED';

export interface AttendanceSheetResponse {
  attendanceId: string | null;
  date: string;
  isMarked: boolean;
  summary: {
    totalStudents: number;
    present: number;
    absent: number;
    late: number;
    /** Null until someone is marked. */
    percentage: number | null;
  };
  students: Array<{
    studentId: string;
    admissionNo: string;
    name: string;
    rollNumber: string | number | null;
    /** Null until this student is marked. */
    status: AttendanceStatus | null;
    reason: string | null;
  }>;
}

export interface SubmitAttendanceInput {
  date: string;
  academicYearId: string;
  classId: string;
  sectionId: string;
  remarks?: string;
  records: Array<{
    studentId: string;
    status: AttendanceStatus;
    reason?: string;
  }>;
}

export interface StudentAttendanceSummary {
  studentId: string;
  summary: {
    totalDays: number;
    /** Late counts as in school, half a day as half. */
    presentDays: number;
    absentDays: number;
    lateDays: number;
    /** Null when nothing is recorded yet. */
    percentage: number | null;
  };
  months: { month: string; rate: number | null }[];
  records: Array<{
    id: string;
    date: string;
    status: AttendanceStatus;
    reason?: string | null;
  }>;
}

/** One class on one day. */
export interface SectionDay {
  id: string;
  name: string;
  classId: string;
  className: string;
  students: number;
  taken: boolean;
  absent: number;
  rate: number | null;
}

export interface AttendanceOverview {
  date: string;
  /** The percentage needed for board exams. */
  needed: number;
  total: { rate: number | null; present: number; absent: number; late: number; taken: number; sections: number };
  sections: SectionDay[];
  /** The last few days with registers, oldest first. */
  days: { date: string; rate: number | null }[];
  low: { id: string; name: string; className: string | null; rate: number }[];
}

export interface ClassDay {
  date: string;
  rate: number | null;
  absent: number;
}
