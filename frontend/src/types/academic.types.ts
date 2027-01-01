/**
 * @file academic.types.ts
 * @description Domain types for Academic Years, Classes, Sections, and Subjects.
 */

export interface AcademicYear {
  id: string;
  name: string;
  startDate: string;
  endDate: string;
  isCurrent: boolean;
  _count?: {
    enrollments: number;
    exams: number;
  };
}

export interface SectionItem {
  id: string;
  name: string;
  capacity?: number;
  classId: string;
  classTeacher?: string;
  studentsCount?: number;
  _count?: {
    enrollments: number;
  };
}

export interface SubjectItem {
  id: string;
  name: string;
  code: string;
  type?: 'THEORY' | 'PRACTICAL' | 'BOTH';
}

export interface ClassItem {
  id: string;
  name: string;
  numericOrder?: number;
  order?: number;
  code?: string;
  subjectsCount?: number;
  totalStudents?: number;
  sections: SectionItem[];
  classSubjects?: Array<{
    id: string;
    subject: SubjectItem;
    teacher?: {
      user: { name: string };
    };
  }>;
  _count?: {
    enrollments: number;
  };
}

/** GET /academics/sections/:id/overview */
export interface SectionOverview {
  id: string;
  name: string;
  classId: string;
  className: string;
  roomNumber: string | null;
  capacity: number;
  attendance: { needed: number; rate: number | null; days: { date: string; rate: number | null }[] };
  exam: { name: string; average: number | null } | null;
  subjects: {
    id: string;
    name: string;
    teacher: { id: string; name: string } | null;
    lessons: number;
    average: number | null;
  }[];
  students: {
    id: string;
    name: string;
    avatarUrl: string | null;
    rollNumber: string | null;
    attendance: number | null;
    average: number | null;
  }[];
}

/** GET /academics/my-subjects — the signed-in student's own section and subjects */
export interface MySubject {
  id: string;
  name: string;
  code: string;
  type?: string;
  weeklyPeriods: number;
  rooms: string[];
  teacher: {
    id: string;
    name: string;
    email: string;
    designation?: string | null;
  } | null;
}

export interface MySubjectsResponse {
  studentId: string;
  enrollment: {
    classId: string;
    sectionId: string;
    className: string;
    sectionName: string;
    homeRoom?: string | null;
    rollNumber?: string | null;
  } | null;
  subjects: MySubject[];
}
