/**
 * @file dashboard.service.ts
 * @description The staff home screens, and the platform admin's overview.
 */
import { api } from '../lib/api';

export interface ExamAverages {
  examId: string;
  name: string;
  averages: { className: string; order: number; subject: string; average: number }[];
}

export interface HomeSection {
  id: string;
  classId: string;
  className: string;
  name: string;
  students: number;
  /** Today's register is saved. */
  taken: boolean;
  rate: number | null;
}

export interface HomeLesson {
  id: string;
  sectionId: string;
  start: string;
  end: string;
  room: string | null;
  subject: string;
  teacher: string | null;
}

/** GET /dashboard */
export interface AdminHomeData {
  date: string;
  counts: { students: number; teachers: number; sections: number };
  attendance: { rate: number | null; absent: number; taken: number; months: { month: string; rate: number | null }[] };
  sections: (HomeSection & { absent: number })[];
  lessons: HomeLesson[];
  waiting: { lessonsWithoutTeacher: number; subjectsWithoutTeacher: number; resultsToPublish: { id: string; name: string }[] };
  exams: { id: string; name: string; startDate: string; endDate: string; status: string }[];
  results: ExamAverages | null;
}

/** GET /dashboard/teacher */
export interface TeacherHomeData {
  teacherId: string;
  date: string;
  sections: (HomeSection & { subjects: string[] })[];
  toCheck: { id: string; title: string; className: string; count: number }[];
  marksToEnter: { id: string; examId: string; exam: string; className: string; subject: string; entered: number; total: number }[];
  results: ExamAverages[];
}

export const dashboardService = {
  getAdminHome: async (): Promise<AdminHomeData> => (await api.get('/dashboard')).data.data,
  getTeacherHome: async (): Promise<TeacherHomeData> => (await api.get('/dashboard/teacher')).data.data,

  /** Get Super Admin Platform Dashboard */
  getSuperAdminDashboard: async (): Promise<any> => {
    const res = await api.get('/admin/dashboard');
    return res.data?.data;
  },
};
