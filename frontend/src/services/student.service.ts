/**
 * @file student.service.ts
 * @description API calls for students and admissions.
 */
import { api } from '../lib/api';
import { uploadService } from './upload.service';
import type { AdmitStudentInput, Student, StudentDetail, StudentListParams, StudentsSummary } from '../types';

/** One row as the API sends it. */
interface StudentRow extends Omit<Student, 'name' | 'rollNo' | 'attendancePercentage'> {
  fullName: string;
  rollNumber: string | null;
  attendancePercentage: number | null;
}

const toStudent = ({ fullName, rollNumber, attendancePercentage, ...s }: StudentRow): Student => ({
  ...s,
  name: fullName,
  rollNo: rollNumber ?? '',
  class: s.class || 'Unassigned',
  section: s.sectionId ? `Section ${s.section}` : '—',
  attendancePercentage: attendancePercentage ?? undefined,
  feeBalance: s.feeBalance ?? null,
  avatarUrl: uploadService.getFileUrl(s.avatarUrl) || undefined,
  parentName: s.parentName || undefined,
  parentPhone: s.parentPhone || undefined,
  bloodGroup: s.bloodGroup || undefined,
});

export const studentService = {
  /** One page of students, and how many there are in all. */
  getPage: async (params: StudentListParams): Promise<{ rows: Student[]; total: number }> => {
    const res = await api.get<{ data: StudentRow[]; meta?: { total: number } }>('/students', { params });
    const rows = res.data.data.map(toStudent);
    return { rows, total: res.data.meta?.total ?? rows.length };
  },

  /** Up to 100 students, for pickers and search. */
  getStudents: async (params?: StudentListParams): Promise<Student[]> =>
    (await studentService.getPage({ pageSize: 100, ...params })).rows,

  getSummary: async (): Promise<StudentsSummary> => (await api.get('/students/summary')).data.data,

  getStudentById: async (studentId: string): Promise<StudentDetail> => (await api.get(`/students/${studentId}`)).data.data,

  admitStudent: async (data: AdmitStudentInput): Promise<{ id: string; admissionNo: string }> =>
    (await api.post('/students', data)).data.data,
};
