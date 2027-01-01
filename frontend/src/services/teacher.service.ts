/**
 * @file teacher.service.ts
 * @description API calls for teachers.
 */
import { api } from '../lib/api';
import { uploadService } from './upload.service';
import type { CreateTeacherInput, Teacher, TeacherProfile } from '../types';

/** One row as the API sends it. */
interface TeacherRow extends Omit<Teacher, 'assigned' | 'phone' | 'qualification' | 'avatarUrl'> {
  phone: string | null;
  qualification: string | null;
  avatarUrl: string | null;
  assignedSubjects: { class: string; subject: string }[];
}

const toTeacher = ({ assignedSubjects, ...t }: TeacherRow): Teacher => ({
  ...t,
  phone: t.phone ?? '',
  qualification: t.qualification ?? '',
  avatarUrl: uploadService.getFileUrl(t.avatarUrl),
  assigned: assignedSubjects,
});

const getPage = async (params: { search?: string; page?: number; pageSize: number }) => {
  const res = await api.get<{ data: TeacherRow[]; meta?: { totalPages: number } }>('/teachers', { params });
  return { rows: res.data.data.map(toTeacher), pages: res.data.meta?.totalPages ?? 1 };
};

export const teacherService = {
  /** Every teacher, unless a page size is given. */
  getTeachers: async (params?: { search?: string; pageSize?: number }): Promise<Teacher[]> => {
    const first = await getPage({ pageSize: 100, ...params });
    if (params?.pageSize || first.pages < 2) return first.rows;
    const rest = await Promise.all(
      Array.from({ length: first.pages - 1 }, (_, i) => getPage({ pageSize: 100, ...params, page: i + 2 })),
    );
    return [first, ...rest].flatMap((p) => p.rows);
  },

  getTeacher: async (id: string): Promise<TeacherProfile> => (await api.get(`/teachers/${id}`)).data.data,

  /** Makes the teacher and their sign-in. */
  createTeacher: async (data: CreateTeacherInput): Promise<{ id: string }> => (await api.post('/teachers', data)).data.data,
};
