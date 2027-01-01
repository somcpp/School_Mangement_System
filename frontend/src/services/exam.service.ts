/**
 * @file exam.service.ts
 * @description Frontend API service for Examinations, date sheets, marks and results.
 */

import { api } from '../lib/api';

export interface ExamSubject {
  id: string;
  examId: string;
  classId: string;
  subjectId: string;
  examDate: string;
  startTime: string;
  endTime: string;
  maxMarks: number;
  passMarks: number;
  roomNumber?: string;
  class?: { name: string };
  subject?: { name: string; code: string };
  _count?: { results: number };
}

/** Until the school publishes an exam, its status follows from the dates. */
export type ExamStatus = 'UPCOMING' | 'ONGOING' | 'COMPLETED' | 'PUBLISHED';

export interface ExamItem {
  id: string;
  schoolId: string;
  academicYearId: string;
  name: string;
  term?: string;
  startDate: string;
  endDate: string;
  status: ExamStatus;
  academicYear?: { name: string };
  subjects?: ExamSubject[];
  _count?: { subjects: number };
}

export interface CreateExamDto {
  academicYearId: string;
  name: string;
  term?: string;
  startDate: string;
  endDate: string;
}

export interface AddExamSubjectDto {
  classId: string;
  subjectId: string;
  examDate: string;
  startTime: string;
  endTime: string;
  maxMarks?: number;
  passMarks?: number;
  roomNumber?: string;
}

export interface SubmitMarksDto {
  examSubjectId: string;
  marks: Array<{
    studentId: string;
    marksObtained: number;
    remarks?: string;
  }>;
}

export interface SubjectResult {
  subjectName: string;
  subjectCode: string;
  maxMarks: number;
  passMarks: number;
  marksObtained: number;
  percentage: number;
  /** Percentage, or null when too few classmates have marks to show one. */
  classAverage: number | null;
  grade: string;
  status: 'PASSED' | 'FAILED';
  remarks?: string;
}

export interface ReportCardResponse {
  school: { name: string; address?: string | null };
  student: {
    id: string;
    admissionNo: string;
    name: string;
    className: string;
    sectionName: string;
    rollNumber?: string | null;
  };
  exam: { id: string; name: string; academicYear: string; startDate: string; status: ExamStatus };
  results: SubjectResult[];
  /** Subjects of the class that have no marks for this student. */
  withoutMarks: string[];
  summary: {
    totalMaxMarks: number;
    totalMarksObtained: number;
    overallPercentage: number;
    overallGrade: string;
    status: 'PASSED' | 'FAILED';
  };
}

/** The report card as the API sends it. */
interface RawReportCard {
  school: ReportCardResponse['school'];
  exam: ReportCardResponse['exam'];
  student: { id: string; admissionNo: string; fullName: string; class: string; section: string; rollNumber: string | null };
  subjects: (Omit<SubjectResult, 'status' | 'remarks'> & { isPassed: boolean; remarks: string | null })[];
  withoutMarks: string[];
  summary: {
    totalMaxMarks: number;
    totalMarksObtained: number;
    percentage: number;
    overallGrade: string;
    resultStatus: 'PASS' | 'FAIL';
  };
}

const toReportCard = ({ student, subjects, summary, ...raw }: RawReportCard): ReportCardResponse => ({
  ...raw,
  student: {
    id: student.id,
    admissionNo: student.admissionNo,
    name: student.fullName,
    className: student.class,
    sectionName: student.section,
    rollNumber: student.rollNumber,
  },
  results: subjects.map(({ isPassed, remarks, ...r }) => ({
    ...r,
    status: isPassed ? 'PASSED' : 'FAILED',
    remarks: remarks ?? undefined,
  })),
  summary: {
    totalMaxMarks: summary.totalMaxMarks,
    totalMarksObtained: summary.totalMarksObtained,
    overallPercentage: summary.percentage,
    overallGrade: summary.overallGrade,
    status: summary.resultStatus === 'FAIL' ? 'FAILED' : 'PASSED',
  },
});

export interface ComingPaper {
  id: string;
  subject: string;
  examDate: string;
  startTime: string;
  endTime: string;
  roomNumber?: string | null;
  maxMarks: number;
  exam: { id: string; name: string };
}

/** GET /exams/students/:id/results */
export interface StudentResults {
  student: { id: string; fullName: string; class: string | null; section: string | null };
  /** Oldest first. */
  reportCards: ReportCardResponse[];
  upcoming: ComingPaper[];
  /** Finished exams whose results are not published yet. */
  waiting: { id: string; name: string }[];
}

export interface ExamPaper {
  id: string;
  classId: string;
  className: string;
  subjectId: string;
  subjectName: string;
  examDate: string;
  startTime: string;
  endTime: string;
  roomNumber: string | null;
  maxMarks: number;
  passMarks: number;
  students: number;
  marksIn: number;
  /** Percentage. */
  average: number | null;
  passed: number;
  canEnter: boolean;
}

export interface ExamClass {
  id: string;
  name: string;
  students: number;
  withMarks: number;
  average: number | null;
  grades: Record<string, number>;
}

/** GET /exams/:id/results. Teachers get only the classes they take. */
export interface ExamSummary {
  exam: Pick<ExamItem, 'id' | 'name' | 'term' | 'startDate' | 'endDate' | 'status'>;
  papers: ExamPaper[];
  classes: ExamClass[];
}

export interface ClassResult {
  id: string;
  name: string;
  rollNumber: string | null;
  section: string;
  papers: number;
  percentage: number | null;
  grade: string | null;
  belowPass: number;
}

export interface MarkSheet {
  paperId: string;
  maxMarks: number;
  passMarks: number;
  students: { id: string; name: string; rollNumber: string | null; section: string; marksObtained: number | null }[];
}

const get = async <T>(path: string, params?: Record<string, string>): Promise<T> =>
  (await api.get<{ data: T }>(path, { params })).data.data;

export const examService = {
  /**
   * Fetch all exams for current school
   */
  async listExams(academicYearId?: string): Promise<ExamItem[]> {
    const params = academicYearId ? { academicYearId } : {};
    const response = await api.get<{ data: ExamItem[] }>('/exams', { params });
    return response.data.data;
  },

  /**
   * Fetch complete exam details with scheduled subjects and result counts
   */
  async getExamDetails(id: string): Promise<ExamItem> {
    const response = await api.get<{ data: ExamItem }>(`/exams/${id}`);
    return response.data.data;
  },

  /**
   * Create a new Exam term
   */
  async createExam(data: CreateExamDto): Promise<ExamItem> {
    const response = await api.post<{ data: ExamItem }>('/exams', data);
    return response.data.data;
  },

  /**
   * Add a scheduled subject / datesheet slot to an Exam
   */
  async addExamSubject(examId: string, data: AddExamSubjectDto): Promise<ExamSubject> {
    const response = await api.post<{ data: ExamSubject }>(`/exams/${examId}/subjects`, data);
    return response.data.data;
  },

  /**
   * Submit marks for students in an exam subject
   */
  async submitMarks(data: SubmitMarksDto): Promise<{ success: boolean; count: number }> {
    const response = await api.post<{ data: { success: boolean; count: number } }>('/exams/marks', data);
    return response.data.data;
  },

  /**
   * One student's report card for one exam
   */
  async getStudentReportCard(examId: string, studentId: string): Promise<ReportCardResponse> {
    return toReportCard(await get<RawReportCard>(`/exams/${examId}/report-card/${studentId}`));
  },

  async getStudentResults(studentId: string): Promise<StudentResults> {
    const data = await get<Omit<StudentResults, 'reportCards'> & { reportCards: RawReportCard[] }>(
      `/exams/students/${studentId}/results`,
    );
    return { ...data, reportCards: data.reportCards.map(toReportCard) };
  },

  getSummary: (examId: string) => get<ExamSummary>(`/exams/${examId}/results`),
  getClassResults: (examId: string, classId: string) => get<ClassResult[]>(`/exams/${examId}/results/${classId}`),
  getMarkSheet: (paperId: string) => get<MarkSheet>(`/exams/papers/${paperId}/marks`),

  /** Show results to families, or take them back. */
  async setPublished(examId: string, published: boolean): Promise<void> {
    await api.patch(`/exams/${examId}/published`, { published });
  },
};
