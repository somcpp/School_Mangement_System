/**
 * @file student.types.ts
 * @description What the API sends about students, and what the admission form sends back.
 */

/** As the API writes it. */
export type AttendanceStatusName = 'PRESENT' | 'ABSENT' | 'LATE' | 'HALF_DAY' | 'EXCUSED';

export type Gender = 'MALE' | 'FEMALE' | 'OTHER';

export interface Student {
  id: string;
  admissionNo: string;
  rollNo?: string;
  firstName?: string;
  lastName?: string;
  name: string;
  email?: string;
  gender: Gender;
  dateOfBirth?: string;
  bloodGroup?: string;
  status: 'ACTIVE' | 'SUSPENDED' | 'INACTIVE';
  class: string;
  section: string;
  classId?: string | null;
  sectionId?: string | null;
  /** Missing when nothing was recorded this year. */
  attendancePercentage?: number;
  /** Null for teachers, who don't see fees. */
  feeBalance?: number | null;
  avatarUrl?: string;
  parentName?: string;
  parentPhone?: string;
}

export interface StudentListParams {
  search?: string;
  classId?: string;
  sectionId?: string;
  /** Only students below the attendance that is needed. */
  low?: boolean;
  sort?: 'name' | 'newest';
  page?: number;
  pageSize?: number;
}

/** GET /students/summary */
export interface StudentsSummary {
  needed: number;
  total: number;
  attendance: number | null;
  low: number;
  classes: { id: string; name: string; students: number; low: number }[];
  lowest: {
    id: string;
    name: string;
    avatarUrl: string | null;
    class: string | null;
    section: string | null;
    attendance: number;
  }[];
}

/** GET /students/:id */
export interface StudentDetail {
  student: {
    id: string;
    admissionNo: string;
    fullName: string;
    dateOfBirth: string;
    gender: Gender;
    bloodGroup: string | null;
    emergencyContact: string | null;
    address: string | null;
    status: string;
    avatarUrl: string | null;
    parent: { relationship: string; phone: string; user: { name: string; email: string } } | null;
    activeEnrollment: {
      rollNumber: string | null;
      class: { id: string; name: string };
      section: { id: string; name: string };
    } | null;
    recentAttendance: { id: string; status: AttendanceStatusName; reason: string | null; attendance: { date: string } }[];
    recentResults: {
      id: string;
      marksObtained: string;
      grade: string | null;
      examSubject: { maxMarks: string; exam: { id: string; name: string }; subject: { id: string; name: string } };
    }[];
  };
  stats: {
    attendancePercentage: number | null;
    totalAttendanceDays: number;
    attendanceCounts: { status: AttendanceStatusName; count: number }[];
    /** Null for teachers. */
    totalFees: number | null;
    paidFees: number | null;
    pendingFees: number | null;
  };
}

export interface AdmitStudentInput {
  admissionNo: string;
  academicYearId: string;
  classId: string;
  sectionId: string;
  rollNumber?: string;
  firstName: string;
  lastName: string;
  dateOfBirth: string;
  gender: Gender;
  bloodGroup?: string;
  emergencyContact?: string;
  address?: string;
  createLoginAccount?: boolean;
  email?: string;
  password?: string;
  avatarUrl?: string;
}
