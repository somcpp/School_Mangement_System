/**
 * @file teacher.types.ts
 * @description What the API sends about teachers, and what the add teacher form sends back.
 */
import type { Gender } from './student.types';

export interface Teacher {
  id: string;
  employeeId: string;
  name: string;
  designation: string;
  email: string;
  phone: string;
  qualification: string;
  avatarUrl: string;
  status: string;
  /** From this year's timetable. */
  lessonsAWeek: number;
  /** The classes and subjects they are given. */
  assigned: { class: string; subject: string }[];
}

/** GET /teachers/:id */
export interface TeacherProfile {
  id: string;
  employeeId: string;
  name: string;
  email: string;
  avatarUrl: string | null;
  status: string;
  phone: string | null;
  designation: string | null;
  qualification: string | null;
  joiningDate: string;
  /** Null when another teacher is looking. */
  address: string | null;
  lastLoginAt: string | null;
  lessonsAWeek: number;
  students: number;
  homework: number;
  exam: string | null;
  teaching: {
    classId: string;
    className: string;
    sectionId: string;
    section: string;
    subjectId: string;
    subject: string;
    lessons: number;
    students: number;
    average: number | null;
  }[];
}

export interface CreateTeacherInput {
  employeeId: string;
  name: string;
  email: string;
  password: string;
  designation?: string;
  qualification?: string;
  gender: Gender;
  phone?: string;
  joiningDate?: string;
  avatarUrl?: string;
}
