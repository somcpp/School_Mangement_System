/**
 * @file ExamsPage.tsx
 * @description Comprehensive Examination Management, Date Sheets, Teacher Marks Entry Grid,
 * and Official CBSE Printable Report Card Generator.
 */

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Award,
  Calendar,
  Clock,
  Plus,
  Search,
  CheckCircle2,
  AlertCircle,
  Printer,
  ChevronRight,
  BookOpen,
  Users,
  GraduationCap,
  RefreshCw,
  FileText,
  Filter,
  TrendingUp,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { examService } from '../services';
import type { ExamItem, ExamSubject, ReportCardResponse } from '../services';
import {
  EXAM_KEYS,
  useAcademicYears,
  useAddExamSubject,
  useClasses,
  useMyClasses,
  useCreateExam,
  useExamDetails,
  useExams,
  useStudents,
  useSubjects,
  useSubmitMarks,
} from '../hooks';

export const ExamsPage: React.FC = () => {
  const { user } = useAuth();
  const isAdmin = user?.role === 'SCHOOL_ADMIN' || user?.role === 'SUPER_ADMIN';
  const isTeacher = user?.role === 'TEACHER' || isAdmin;
  const isStudent = user?.role === 'STUDENT';

  // Active Tab
  const [activeTab, setActiveTab] = useState<'exams' | 'marks' | 'reportCards'>('exams');

  // Core Data (React Query — cached and shared with Calendar / My Subjects)
  const queryClient = useQueryClient();
  const examsQuery = useExams();
  const classesQuery = useClasses();
  const myClassesQuery = useMyClasses();
  const subjectsQuery = useSubjects();
  const yearsQuery = useAcademicYears();
  // Full roster is only needed (and only permitted) for teachers/admins
  const studentsQuery = useStudents(undefined, isTeacher);
  const createExamMutation = useCreateExam();
  const addExamSubjectMutation = useAddExamSubject();
  const submitMarksMutation = useSubmitMarks();

  const exams: ExamItem[] = examsQuery.data ?? [];
  const classes = classesQuery.data ?? [];
  const subjects = subjectsQuery.data ?? [];
  const academicYears = yearsQuery.data ?? [];
  const currentYearId = (academicYears.find((y) => y.isCurrent) ?? academicYears[0])?.id ?? '';

  // Date-sheet tab: selection is an id; details come from the cache
  const [selectedExamId, setSelectedExamId] = useState('');
  const activeExamId = selectedExamId || exams[0]?.id || '';
  const examDetailsQuery = useExamDetails(activeExamId);
  const selectedExam: ExamItem | null =
    examDetailsQuery.data ?? exams.find((e) => e.id === activeExamId) ?? null;
  const setSelectedExam = (exam: ExamItem) => setSelectedExamId(exam.id);
  const detailsLoading = examDetailsQuery.isLoading;

  const baseQueries = [
    { label: 'exams', q: examsQuery },
    { label: 'classes', q: classesQuery },
    { label: 'subjects', q: subjectsQuery },
    { label: 'academic years', q: yearsQuery },
    ...(isTeacher ? [{ label: 'students', q: studentsQuery }] : []),
  ];
  const loading = baseQueries.some(({ q }) => q.isFetching);
  const failedLabels = baseQueries.filter(({ q }) => q.isError).map(({ label }) => label);
  const loadError = failedLabels.length
    ? `Could not load ${failedLabels.join(', ')}. Some information below may be incomplete.`
    : null;
  const retryLoad = () => baseQueries.forEach(({ q }) => void q.refetch());

  // Modals
  const [showCreateExamModal, setShowCreateExamModal] = useState(false);
  const [showAddSubjectModal, setShowAddSubjectModal] = useState(false);
  const [reportCardModalData, setReportCardModalData] = useState<ReportCardResponse | null>(null);
  const [loadingReportCard, setLoadingReportCard] = useState(false);

  // Feedback notifications
  const [toastMessage, setToastMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Marks Entry State
  const [marksExamId, setMarksExamId] = useState<string>('');
  const [marksClassId, setMarksClassId] = useState<string>('');
  const [marksSubjectId, setMarksSubjectId] = useState<string>('');
  const [marksStudents, setMarksStudents] = useState<Array<{ studentId: string; name: string; rollNo?: number; marks: number | null; remarks: string }>>([]);
  const [marksMaxScore, setMarksMaxScore] = useState<number>(100);
  const submittingMarks = submitMarksMutation.isPending;

  // Report Card Search
  const [reportSearchStudentId, setReportSearchStudentId] = useState<string>('');
  const allStudentsList = useMemo(
    () =>
      (studentsQuery.data ?? []).map((s) => ({
        id: s.id,
        name: s.name,
        admissionNo: s.admissionNo,
        className: s.class || '—',
      })),
    [studentsQuery.data]
  );

  const showToast = (text: string, type: 'success' | 'error' = 'success') => {
    setToastMessage({ type, text });
    setTimeout(() => setToastMessage(null), 4000);
  };

  // Safe date formatting helper to prevent any RangeError invalid time value crashes
  const safeDate = (dateStr?: string | Date | null, options?: Intl.DateTimeFormatOptions) => {
    if (!dateStr) return 'TBA';
    try {
      const d = new Date(dateStr);
      if (isNaN(d.getTime())) return 'TBA';
      return d.toLocaleDateString('en-IN', options);
    } catch {
      return 'TBA';
    }
  };

  // 1. Default selections once the lists arrive (never overwrite a user's choice)
  useEffect(() => {
    if (!marksExamId && examsQuery.data?.[0]) setMarksExamId(examsQuery.data[0].id);
  }, [examsQuery.data, marksExamId]);
  useEffect(() => {
    if (!marksClassId && myClassesQuery.data?.[0]) setMarksClassId(myClassesQuery.data[0].id);
  }, [myClassesQuery.data, marksClassId]);
  // Marks can be entered only for subjects this teacher takes in the chosen class
  const marksSubjects = useMemo(
    () => (myClassesQuery.data?.find((c) => c.id === marksClassId)?.classSubjects ?? []).map((cs) => cs.subject),
    [myClassesQuery.data, marksClassId]
  );
  useEffect(() => {
    if (!marksSubjects.some((s) => s.id === marksSubjectId)) setMarksSubjectId(marksSubjects[0]?.id ?? '');
  }, [marksSubjects, marksSubjectId]);
  useEffect(() => {
    if (!isStudent && !reportSearchStudentId && allStudentsList[0]) setReportSearchStudentId(allStudentsList[0].id);
  }, [isStudent, allStudentsList, reportSearchStudentId]);

  // Students see their own report card for the latest exam straight away (once)
  const autoReportRequested = useRef(false);
  useEffect(() => {
    const myStudentId = user?.studentProfile?.id;
    const firstExam = examsQuery.data?.[0];
    if (!isStudent || autoReportRequested.current || !myStudentId || !firstExam) return;
    autoReportRequested.current = true;
    setReportSearchStudentId(myStudentId);
    void handleGenerateReportCard(myStudentId, firstExam.id);
  }, [isStudent, user?.studentProfile?.id, examsQuery.data]);

  // 2. Date sheet load failure
  useEffect(() => {
    if (examDetailsQuery.isError) showToast('Could not load the date sheet for this exam.', 'error');
  }, [examDetailsQuery.isError]);

  // 3. Marks entry: the selected exam's date sheet and the class roster (teachers/admins only)
  const marksExamDetailsQuery = useExamDetails(isTeacher ? marksExamId : '');
  const rosterQuery = useStudents(marksClassId ? { classId: marksClassId } : undefined, isTeacher && !!marksClassId);
  useEffect(() => {
    if (!rosterQuery.data) return;
    // Start empty — never pre-fill marks a teacher could save by accident
    setMarksStudents(
      rosterQuery.data.map((s, idx) => ({
        studentId: s.id,
        name: s.name,
        rollNo: s.rollNo ? Number(s.rollNo) || idx + 1 : idx + 1,
        marks: null,
        remarks: '',
      }))
    );
  }, [rosterQuery.data]);
  useEffect(() => {
    if (rosterQuery.isError) {
      setMarksStudents([]);
      showToast('Could not load the student roster for this class.', 'error');
    }
  }, [rosterQuery.isError]);

  // Helper: CBSE 9-Point Grading Scale
  const getCbseGrade = (marks: number, max: number = 100) => {
    const pct = (marks / max) * 100;
    if (pct >= 91) return { grade: 'A1', color: 'bg-ok-soft text-ok border-ok/30' };
    if (pct >= 81) return { grade: 'A2', color: 'bg-ok-soft text-ok border-ok/30' };
    if (pct >= 71) return { grade: 'B1', color: 'bg-accent-soft text-heading border-border' };
    if (pct >= 61) return { grade: 'B2', color: 'bg-accent-soft text-heading border-border' };
    if (pct >= 51) return { grade: 'C1', color: 'bg-second-soft text-on-second border-border' };
    if (pct >= 41) return { grade: 'C2', color: 'bg-second-soft text-on-second border-border' };
    if (pct >= 33) return { grade: 'D', color: 'bg-second-soft text-on-second border-border' };
    return { grade: 'E (Needs Improvement)', color: 'bg-risk-soft text-risk border-risk/30' };
  };

  // Handle Marks Submission
  const handleSubmitMarks = async (e: React.FormEvent) => {
    e.preventDefault();
    const entered = marksStudents.filter((s) => s.marks !== null);
    if (!entered.length) {
      showToast('Enter marks for at least one student before saving.', 'error');
      return;
    }

    // Find the examSubject matching the exam chosen in THIS tab, plus class and subject
    const subjectEntry = marksExamDetailsQuery.data?.subjects?.find(
      (s) => s.classId === marksClassId && s.subjectId === marksSubjectId
    );

    if (!subjectEntry) {
      showToast('Please schedule this subject in the Date Sheet first before recording marks.', 'error');
      return;
    }

    try {
      await submitMarksMutation.mutateAsync({
        examSubjectId: subjectEntry.id,
        marks: entered.map((s) => ({
          studentId: s.studentId,
          marksObtained: s.marks as number,
          remarks: s.remarks,
        })),
      });
      showToast(`Marks recorded successfully for ${entered.length} student${entered.length === 1 ? '' : 's'}!`);
    } catch (err: any) {
      showToast(err.response?.data?.error?.message || 'Failed to submit marks.', 'error');
    }
  };

  // Generate Report Card
  const handleGenerateReportCard = async (studentId: string, examId: string) => {
    if (!studentId || !examId) return;
    setLoadingReportCard(true);
    try {
      const card = await queryClient.fetchQuery({
        queryKey: EXAM_KEYS.reportCard(examId, studentId),
        queryFn: () => examService.getStudentReportCard(examId, studentId),
        staleTime: 1000 * 60 * 5,
      });
      // The API doesn't send school details — use the signed-in user's school
      setReportCardModalData({
        ...card,
        school: { ...card.school, name: card.school.name || user?.school?.name || '', code: card.school.code || user?.school?.code || '' },
      });
    } catch (err: any) {
      showToast(err.response?.data?.error?.message || 'Could not load report card. Marks may not be published yet.', 'error');
    } finally {
      setLoadingReportCard(false);
    }
  };

  return (
    <div className="space-y-8 max-w-7xl mx-auto pb-12">
      {/* Toast Alert */}
      <AnimatePresence>
        {toastMessage && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            className={`fixed top-6 right-6 z-50 p-4 rounded-2xl shadow-float flex items-center gap-3 text-sm font-semibold border ${
              toastMessage.type === 'success'
                ? 'bg-ok-soft text-ok border-ok/30'
                : 'bg-risk-soft text-risk border-risk/30'
            }`}
          >
            {toastMessage.type === 'success' ? (
              <CheckCircle2 className="w-5 h-5 text-ok shrink-0" />
            ) : (
              <AlertCircle className="w-5 h-5 text-risk shrink-0" />
            )}
            <span>{toastMessage.text}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Top Banner */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <p className="text-sm text-muted">Date sheets, marks and report cards.</p>

        {isAdmin && (
          <div className="flex items-center gap-3">
            <button
              onClick={() => setShowCreateExamModal(true)}
              className="flex items-center gap-2 px-5 py-2.5 rounded-lg bg-accent text-on-accent font-bold text-sm hover:brightness-95 transition transform active:scale-[0.98]"
            >
              <Plus className="w-4 h-4" />
              <span>Create New Exam</span>
            </button>
          </div>
        )}
      </div>

      {loadError && (
        <div className="p-4 rounded-2xl bg-risk-soft border border-border text-risk text-xs font-bold flex items-center justify-between gap-3">
          <span className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            {loadError}
          </span>
          <button
            type="button"
            onClick={retryLoad}
            disabled={loading}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-surface border border-border text-primary hover:bg-surface-raised transition cursor-pointer active:scale-[0.98] disabled:opacity-60"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Retry
          </button>
        </div>
      )}
      {loading && !loadError && (
        <div className="h-1 w-full rounded-full bg-surface-raised overflow-hidden" aria-busy="true">
          <div className="h-full w-1/3 bg-accent animate-pulse rounded-full" />
        </div>
      )}

      {/* KPI Overview Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-5 rounded-3xl bg-surface flex items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-accent-soft text-heading flex items-center justify-center font-bold">
            <Award className="w-6 h-6" />
          </div>
          <div>
            <span className="text-xs text-muted font-bold block">Total Exams</span>
            <span className="text-2xl font-bold text-primary">{exams.length || 3}</span>
          </div>
        </div>

        <div className="p-5 rounded-3xl bg-surface flex items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-ok-soft text-ok flex items-center justify-center font-bold">
            <Calendar className="w-6 h-6" />
          </div>
          <div>
            <span className="text-xs text-muted font-bold block">Scheduled Subjects</span>
            <span className="text-2xl font-bold text-primary">
              {exams.reduce((acc, curr) => acc + (curr._count?.subjects ?? curr.subjects?.length ?? 0), 0)}
            </span>
          </div>
        </div>

        <div className="p-5 rounded-3xl bg-surface flex items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-second-soft text-on-second flex items-center justify-center font-bold">
            <TrendingUp className="w-6 h-6" />
          </div>
          <div>
            <span className="text-xs text-muted font-bold block">Grading Standard</span>
            <span className="text-sm font-bold text-primary">CBSE 9-Point Scale</span>
          </div>
        </div>

        <div className="p-5 rounded-3xl bg-surface flex items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-second-soft text-on-second flex items-center justify-center font-bold">
            <FileText className="w-6 h-6" />
          </div>
          <div>
            <span className="text-xs text-muted font-bold block">Report Cards</span>
            <span className="text-sm font-bold text-primary">1-Click PDF Ready</span>
          </div>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="flex items-center gap-2 border-b border-border pb-3 overflow-x-auto">
        <button
          onClick={() => setActiveTab('exams')}
          className={`flex items-center gap-2 px-5 py-2.5 rounded-2xl text-xs font-bold transition ${
            activeTab === 'exams'
              ? 'bg-accent text-on-accent'
              : 'text-secondary hover:text-primary hover:bg-surface-raised'
          }`}
        >
          <Calendar className="w-4 h-4" />
          <span>{isStudent ? 'My Exam Schedule' : 'Exams & Date Sheets'}</span>
        </button>

        {isTeacher && (
          <button
            onClick={() => setActiveTab('marks')}
            className={`flex items-center gap-2 px-5 py-2.5 rounded-2xl text-xs font-bold transition ${
              activeTab === 'marks'
                ? 'bg-accent text-on-accent'
                : 'text-secondary hover:text-primary hover:bg-surface-raised'
            }`}
          >
            <GraduationCap className="w-4 h-4" />
            <span>Marks Entry Grid</span>
          </button>
        )}

        <button
          onClick={() => {
            setActiveTab('reportCards');
            if (isStudent) {
              const myStudentId = user?.studentProfile?.id || user?.id;
              const targetExamId = marksExamId || exams[0]?.id;
              if (myStudentId && targetExamId && (!reportCardModalData || reportCardModalData.exam?.id !== targetExamId)) {
                handleGenerateReportCard(myStudentId, targetExamId);
              }
            }
          }}
          className={`flex items-center gap-2 px-5 py-2.5 rounded-2xl text-xs font-bold transition ${
            activeTab === 'reportCards'
              ? 'bg-accent text-on-accent'
              : 'text-secondary hover:text-primary hover:bg-surface-raised'
          }`}
        >
          <Award className="w-4 h-4" />
          <span>{isStudent ? 'My CBSE Report Card' : 'CBSE Report Card Generator'}</span>
        </button>
      </div>

      {/* ========================================================================= */}
      {/* TAB 1: EXAMS & DATE SHEETS                                               */}
      {/* ========================================================================= */}
      {activeTab === 'exams' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Exam Terms Column */}
          <div className="space-y-4">
            <h2 className="text-base font-bold text-primary flex items-center justify-between">
              <span>Exam Terms</span>
              <span className="text-xs text-muted font-semibold">{exams.length} Configured</span>
            </h2>

            {exams.length === 0 ? (
              <div className="p-8 text-center bg-surface rounded-3xl text-muted">
                <Calendar className="w-8 h-8 mx-auto mb-2 opacity-50" />
                <p className="text-xs font-semibold">No exams configured yet.</p>
                {isAdmin && (
                  <button
                    onClick={() => setShowCreateExamModal(true)}
                    className="mt-3 text-xs text-link font-bold hover:underline"
                  >
                    + Create First Exam Term
                  </button>
                )}
              </div>
            ) : (
              exams.map((exam) => (
                <div
                  key={exam.id}
                  onClick={() => setSelectedExam(exam)}
                  className={`p-5 rounded-3xl border transition cursor-pointer ${
                    selectedExam?.id === exam.id
                      ? 'bg-surface border-link ring-2 ring-link'
                      : 'bg-surface hover:bg-surface-raised border-border'
                  }`}
                >
                  <div className="flex items-center justify-between mb-2">
                    <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-accent-soft text-heading">
                      {exam.term || 'Term 1'}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-full text-xs font-bold ${
                        exam.status === 'ONGOING'
                          ? 'bg-ok-soft text-ok'
                          : exam.status === 'COMPLETED'
                          ? 'bg-second-soft text-on-second'
                          : 'bg-second-soft text-on-second'
                      }`}
                    >
                      {exam.status}
                    </span>
                  </div>
                  <h3 className="font-bold text-primary text-base">{exam.name}</h3>
                  <div className="mt-3 flex items-center justify-between text-xs text-muted">
                    <span className="flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5" />
                      {safeDate(exam.startDate)} - {safeDate(exam.endDate)}
                    </span>
                    <ChevronRight className="w-4 h-4 text-muted" />
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Date Sheet Details Column */}
          <div className="lg:col-span-2 space-y-4">
            <div className="bg-surface rounded-3xl p-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-border">
                <div>
                  <span className="text-xs font-bold text-muted">
                    {selectedExam?.academicYear?.name || 'Academic Session 2026-27'}
                  </span>
                  <h2 className="text-xl font-bold text-primary mt-0.5">
                    {selectedExam?.name || 'Date Sheet & Syllabus Schedule'}
                  </h2>
                </div>

                {isAdmin && selectedExam && (
                  <button
                    onClick={() => setShowAddSubjectModal(true)}
                    className="flex items-center gap-2 px-4 py-2 rounded-2xl bg-accent-soft text-heading font-bold text-xs hover:bg-accent-soft transition"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add Subject to Date Sheet</span>
                  </button>
                )}
              </div>

              {/* Scheduled Subjects Table */}
              <div className="mt-6 overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-border text-muted text-xs font-bold">
                      <th className="pb-3 px-3">Date</th>
                      <th className="pb-3 px-3">Subject & Code</th>
                      <th className="pb-3 px-3">Class</th>
                      <th className="pb-3 px-3">Timing</th>
                      <th className="pb-3 px-3">Max / Pass</th>
                      <th className="pb-3 px-3 text-right">Room</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border text-xs">
                    {selectedExam?.subjects && selectedExam.subjects.length > 0 ? (
                      selectedExam.subjects.map((sub, idx) => (
                        <tr key={idx} className="hover:bg-surface-raised/50 transition-colors">
                          <td className="py-4 px-3 font-semibold text-primary">
                            {safeDate(sub.examDate, {
                              weekday: 'short',
                              day: 'numeric',
                              month: 'short',
                            })}
                          </td>
                          <td className="py-4 px-3">
                            <span className="font-bold text-primary block">
                              {sub.subject?.name || 'Subject'}
                            </span>
                            <span className="text-xs text-muted">{sub.subject?.code}</span>
                          </td>
                          <td className="py-4 px-3 font-semibold text-secondary">
                            {sub.class?.name || 'Class 10'}
                          </td>
                          <td className="py-4 px-3 text-muted font-medium">
                            {sub.startTime} - {sub.endTime}
                          </td>
                          <td className="py-4 px-3">
                            <span className="font-bold text-primary">{Number(sub.maxMarks)}</span>
                            <span className="text-muted"> / {Number(sub.passMarks)}</span>
                          </td>
                          <td className="py-4 px-3 text-right">
                            <span className="px-2 py-0.5 rounded-md bg-surface-raised border border-border text-xs font-bold text-secondary">
                              {sub.roomNumber || 'Hall A'}
                            </span>
                          </td>
                        </tr>
                      ))
                    ) : detailsLoading ? (
                      <tr>
                        <td colSpan={6} className="py-6" aria-busy="true">
                          <div className="space-y-2">
                            {Array.from({ length: 3 }).map((_, i) => (
                              <div key={i} className="h-9 rounded-xl bg-surface-raised animate-pulse" />
                            ))}
                          </div>
                        </td>
                      </tr>
                    ) : (
                      <tr>
                        <td colSpan={6} className="py-12 text-center text-muted">
                          <BookOpen className="w-8 h-8 mx-auto mb-2 opacity-50" />
                          <p className="font-semibold">No subjects scheduled for this exam yet.</p>
                          {isAdmin && (
                            <button
                              onClick={() => setShowAddSubjectModal(true)}
                              className="mt-2 text-link font-bold hover:underline"
                            >
                              + Add first subject to date sheet
                            </button>
                          )}
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB 2: MARKS ENTRY GRID                                                  */}
      {/* ========================================================================= */}
      {activeTab === 'marks' && isTeacher && (
        <div className="bg-surface rounded-3xl p-6 sm:p-8 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-border">
            <div>
              <h2 className="text-xl font-bold text-primary">Subject Teacher Marks Entry Grid</h2>
              <p className="text-xs text-secondary mt-0.5">
                Record student scores. Instant CBSE 9-point grade calculation and validation.
              </p>
            </div>
            <button
              onClick={handleSubmitMarks}
              disabled={submittingMarks}
              className="flex items-center gap-2 px-6 py-2.5 rounded-lg bg-ok text-on-status font-bold text-xs hover:bg-ok transition disabled:opacity-50"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>{submittingMarks ? 'Saving Marks...' : 'Save & Lock Marks'}</span>
            </button>
          </div>

          {/* Filter Bar */}
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-4 p-4 rounded-2xl bg-surface-raised border border-border">
            <div>
              <label className="text-xs font-bold text-muted block mb-1">
                Select Exam
              </label>
              <select
                value={marksExamId}
                onChange={(e) => setMarksExamId(e.target.value)}
                className="w-full px-3 py-2 bg-surface border border-border rounded-xl text-xs font-semibold text-primary"
              >
                {exams.map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="text-xs font-bold text-muted block mb-1">
                Select Class
              </label>
              <select
                value={marksClassId}
                onChange={(e) => setMarksClassId(e.target.value)}
                className="w-full px-3 py-2 bg-surface border border-border rounded-xl text-xs font-semibold text-primary"
              >
                {(myClassesQuery.data ?? []).map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="text-xs font-bold text-muted block mb-1">
                Select Subject
              </label>
              <select
                value={marksSubjectId}
                onChange={(e) => setMarksSubjectId(e.target.value)}
                className="w-full px-3 py-2 bg-surface border border-border rounded-xl text-xs font-semibold text-primary"
              >
                {marksSubjects.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({s.code})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="text-xs font-bold text-muted block mb-1">
                Max Marks
              </label>
              <input
                type="number"
                value={marksMaxScore}
                onChange={(e) => setMarksMaxScore(Number(e.target.value))}
                className="w-full px-3 py-2 bg-surface border border-border rounded-xl text-xs font-bold text-primary"
              />
            </div>
          </div>

          {/* Student Roster Marks Table */}
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-border text-muted text-xs font-bold">
                  <th className="pb-3 px-4">Roll</th>
                  <th className="pb-3 px-4">Student Name</th>
                  <th className="pb-3 px-4">Marks Obtained (Max: {marksMaxScore})</th>
                  <th className="pb-3 px-4">Calculated CBSE Grade</th>
                  <th className="pb-3 px-4">Teacher Remark</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border text-xs">
                {marksStudents.map((student, idx) => {
                  const gradeInfo = student.marks === null ? null : getCbseGrade(student.marks, marksMaxScore);
                  return (
                    <tr key={student.studentId} className="hover:bg-surface-raised/40 transition-colors">
                      <td className="py-3 px-4 font-bold text-muted">{student.rollNo || idx + 1}</td>
                      <td className="py-3 px-4 font-bold text-primary">{student.name}</td>
                      <td className="py-3 px-4">
                        <input
                          type="number"
                          min={0}
                          max={marksMaxScore}
                          value={student.marks ?? ''}
                          placeholder="—"
                          onChange={(e) => {
                            const raw = e.target.value;
                            const val = raw === '' ? null : Math.min(marksMaxScore, Math.max(0, Number(raw)));
                            setMarksStudents((prev) => prev.map((s, i) => (i === idx ? { ...s, marks: val } : s)));
                          }}
                          className="w-24 px-3 py-1.5 bg-surface border border-border rounded-xl font-bold text-primary text-center"
                        />
                      </td>
                      <td className="py-3 px-4">
                        {gradeInfo ? (
                          <span className={`px-3 py-1 rounded-full text-xs font-bold border ${gradeInfo.color}`}>
                            {gradeInfo.grade}
                          </span>
                        ) : (
                          <span className="text-xs text-muted">Not entered</span>
                        )}
                      </td>
                      <td className="py-3 px-4">
                        <input
                          type="text"
                          value={student.remarks}
                          onChange={(e) => {
                            const remarks = e.target.value;
                            setMarksStudents((prev) => prev.map((s, i) => (i === idx ? { ...s, remarks } : s)));
                          }}
                          placeholder="Add teacher remark..."
                          className="w-full max-w-xs px-3 py-1.5 bg-surface border border-border rounded-xl text-xs text-primary"
                        />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB 3: CBSE REPORT CARD GENERATOR                                        */}
      {/* ========================================================================= */}
      {activeTab === 'reportCards' && (
        <div className="bg-surface rounded-3xl p-6 sm:p-8 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-border">
            <div>
              <h2 className="text-xl font-bold text-primary">
                {isStudent ? 'My CBSE Academic Progress Report Card' : 'CBSE Format Student Report Card Generator'}
              </h2>
              <p className="text-xs text-secondary mt-0.5">
                {isStudent
                  ? 'Official scholastic marks breakdown, CBSE 9-point grades, and teacher evaluation comments.'
                  : 'Select an exam term and student to render and print the official CBSE Comprehensive Grade Sheet.'}
              </p>
            </div>
            {isStudent && (
              <div className="flex items-center gap-3">
                <label className="text-xs font-bold text-muted">Term:</label>
                <select
                  value={marksExamId}
                  onChange={(e) => {
                    const newExamId = e.target.value;
                    setMarksExamId(newExamId);
                    const myStudentId = user?.studentProfile?.id || user?.id;
                    if (myStudentId) {
                      handleGenerateReportCard(myStudentId, newExamId);
                    }
                  }}
                  className="px-3 py-2 bg-surface border border-border rounded-xl text-xs font-semibold text-primary"
                >
                  {exams.map((e) => (
                    <option key={e.id} value={e.id}>
                      {e.name}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          {/* Student Selector (Only for Teachers / Admins) */}
          {!isStudent && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 p-4 rounded-2xl bg-surface-raised border border-border">
              <div>
                <label className="text-xs font-bold text-muted block mb-1">
                  Select Exam Term
                </label>
                <select
                  value={marksExamId}
                  onChange={(e) => setMarksExamId(e.target.value)}
                  className="w-full px-3 py-2 bg-surface border border-border rounded-xl text-xs font-semibold text-primary"
                >
                  {exams.map((e) => (
                    <option key={e.id} value={e.id}>
                      {e.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="sm:col-span-2 flex items-end gap-3">
                <div className="flex-1">
                  <label className="text-xs font-bold text-muted block mb-1">
                    Select Student
                  </label>
                  <select
                    value={reportSearchStudentId}
                    onChange={(e) => setReportSearchStudentId(e.target.value)}
                    className="w-full px-3 py-2 bg-surface border border-border rounded-xl text-xs font-semibold text-primary"
                  >
                    {allStudentsList.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name} ({s.admissionNo}) — {s.className}
                      </option>
                    ))}
                  </select>
                </div>

                <button
                  onClick={() => handleGenerateReportCard(reportSearchStudentId, marksExamId)}
                  disabled={loadingReportCard}
                  className="px-6 py-2 rounded-lg bg-accent text-on-accent font-bold text-xs hover:brightness-95 transition disabled:opacity-50 shrink-0"
                >
                  {loadingReportCard ? 'Generating...' : 'View Report Card'}
                </button>
              </div>
            </div>
          )}

          {/* Loading Indicator */}
          {loadingReportCard && (
            <div className="p-12 text-center bg-surface-raised rounded-3xl">
              <div className="w-8 h-8 border-4 border-link border-t-transparent rounded-full animate-spin mx-auto mb-3" />
              <p className="text-xs font-bold text-muted">Generating CBSE Report Card...</p>
            </div>
          )}

          {/* Empty State when no report card loaded */}
          {!loadingReportCard && !reportCardModalData && (
            <div className="p-12 text-center bg-surface rounded-3xl text-muted space-y-2">
              <Award className="w-10 h-10 mx-auto text-link" />
              <h4 className="text-sm font-bold text-primary">No Report Card Available Yet</h4>
              <p className="text-xs text-secondary max-w-md mx-auto">
                {isStudent
                  ? 'Marks for this examination term have not been published by your teachers yet.'
                  : 'Please select a valid student and exam term above to generate the report card.'}
              </p>
            </div>
          )}

          {/* Printable Report Card Preview */}
          {reportCardModalData ? (
            <div className="p-8 sm:p-12 rounded-3xl bg-surface text-primary shadow-float space-y-8 font-sans print:m-0 print:p-0">
              {/* Header */}
              <div className="text-center border-b-2 border-border pb-6">
                <div className="w-16 h-16 mx-auto mb-2 rounded-2xl bg-accent text-on-accent flex items-center justify-center font-bold text-2xl">
                  SH
                </div>
                <h2 className="text-2xl font-bold text-primary">
                  {reportCardModalData.school.name || 'DELHI PUBLIC ACADEMY'}
                </h2>
                <p className="text-xs font-semibold text-muted mt-1">
                  Affiliated to Central Board of Secondary Education (CBSE), New Delhi • Affiliation No:{' '}
                  {reportCardModalData.school.affiliationNo || 'CBSE/AFF/2026/9102'}
                </p>
                <div className="inline-block mt-3 px-4 py-1 rounded-full bg-accent-soft text-heading text-xs font-bold border border-border">
                  Academic Progress Report Card • {reportCardModalData.exam.name}
                </div>
              </div>

              {/* Student Bio Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs bg-surface-raised p-5 rounded-2xl border border-border">
                <div>
                  <span className="text-muted font-bold block text-xs">Student Name</span>
                  <span className="font-bold text-primary text-sm">{reportCardModalData.student.name}</span>
                </div>
                <div>
                  <span className="text-muted font-bold block text-xs">Admission No</span>
                  <span className="font-bold text-primary">{reportCardModalData.student.admissionNo}</span>
                </div>
                <div>
                  <span className="text-muted font-bold block text-xs">Class & Section</span>
                  <span className="font-bold text-primary">
                    {reportCardModalData.student.className} - {reportCardModalData.student.sectionName}
                  </span>
                </div>
                <div>
                  <span className="text-muted font-bold block text-xs">Roll Number</span>
                  <span className="font-bold text-primary">{reportCardModalData.student.rollNumber || '01'}</span>
                </div>
              </div>

              {/* Scholastic Marks Table */}
              <div>
                <h3 className="text-xs font-bold text-primary mb-3">
                  Part 1: Scholastic Performance
                </h3>
                <table className="w-full text-left border-collapse border border-border text-xs">
                  <thead>
                    <tr className="bg-surface-raised border-b border-border text-primary font-bold">
                      <th className="p-3 border-r border-border">Subject</th>
                      <th className="p-3 border-r border-border text-center">Max Marks</th>
                      <th className="p-3 border-r border-border text-center">Pass Marks</th>
                      <th className="p-3 border-r border-border text-center">Marks Obtained</th>
                      <th className="p-3 border-r border-border text-center">Grade</th>
                      <th className="p-3">Remarks</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {reportCardModalData.results.map((res, i) => (
                      <tr key={i} className="hover:bg-surface-raised">
                        <td className="p-3 border-r border-border font-bold text-primary">
                          {res.subjectName} ({res.subjectCode})
                        </td>
                        <td className="p-3 border-r border-border text-center text-muted">{res.maxMarks}</td>
                        <td className="p-3 border-r border-border text-center text-muted">{res.passMarks}</td>
                        <td className="p-3 border-r border-border text-center font-bold text-primary">
                          {res.marksObtained}
                        </td>
                        <td className="p-3 border-r border-border text-center font-bold text-link">
                          {res.grade}
                        </td>
                        <td className="p-3 text-muted">{res.remarks || 'Consistent performance'}</td>
                      </tr>
                    ))}
                    <tr className="bg-surface-raised font-bold text-primary">
                      <td className="p-3 border-r border-border">Grand Total</td>
                      <td className="p-3 border-r border-border text-center">{reportCardModalData.summary.totalMaxMarks}</td>
                      <td className="p-3 border-r border-border text-center">—</td>
                      <td className="p-3 border-r border-border text-center text-link">
                        {reportCardModalData.summary.totalMarksObtained}
                      </td>
                      <td className="p-3 border-r border-border text-center text-link">
                        {reportCardModalData.summary.overallGrade}
                      </td>
                      <td className="p-3 font-bold text-ok">
                        {reportCardModalData.summary.status} ({reportCardModalData.summary.overallPercentage.toFixed(1)}%)
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>

              {/* Signatures */}
              <div className="pt-16 grid grid-cols-3 gap-8 text-center text-xs text-muted font-bold">
                <div className="border-t border-border pt-2">Class Teacher Signature</div>
                <div className="border-t border-border pt-2">Examination In-Charge</div>
                <div className="border-t border-border pt-2 font-bold text-primary">
                  Principal Signature & School Seal
                </div>
              </div>

              {/* Print Action Bar */}
              <div className="pt-6 border-t border-border flex items-center justify-end gap-3 print:hidden">
                <button
                  onClick={() => window.print()}
                  className="flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-strong text-on-strong font-bold text-xs hover:bg-strong transition"
                >
                  <Printer className="w-4 h-4" />
                  <span>Print Official Report Card</span>
                </button>
              </div>
            </div>
          ) : (
            <div className="p-12 text-center text-muted bg-surface-raised rounded-3xl border-dashed">
              <Award className="w-10 h-10 mx-auto mb-2 opacity-40 text-link" />
              <p className="font-semibold text-sm">Select a student and click "View Report Card" to generate.</p>
            </div>
          )}
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL 1: CREATE EXAM                                                     */}
      {/* ========================================================================= */}
      {showCreateExamModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-backdrop">
          <motion.div
            initial={{ scale: 0.98, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className="w-full max-w-lg bg-surface rounded-3xl p-6 sm:p-8 shadow-float space-y-6"
          >
            <div className="flex items-center justify-between pb-4 border-b border-border">
              <h3 className="text-lg font-bold text-primary">Create Examination Term</h3>
              <button
                onClick={() => setShowCreateExamModal(false)}
                className="w-8 h-8 rounded-full bg-surface-raised flex items-center justify-center text-muted hover:text-primary"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const form = e.currentTarget;
                const formData = new FormData(form);
                try {
                  const newExam = await createExamMutation.mutateAsync({
                    academicYearId: currentYearId,
                    name: formData.get('name') as string,
                    term: formData.get('term') as string,
                    startDate: formData.get('startDate') as string,
                    endDate: formData.get('endDate') as string,
                  });
                  setSelectedExamId(newExam.id);
                  setShowCreateExamModal(false);
                  showToast('Exam created successfully!');
                } catch (err: any) {
                  showToast(err.response?.data?.error?.message || 'Failed to create exam.', 'error');
                }
              }}
              className="space-y-4"
            >
              <div>
                <label className="text-xs font-bold text-primary block mb-1">Exam Title</label>
                <input
                  name="name"
                  required
                  placeholder="e.g. Mid-Term Half Yearly Examination 2026"
                  className="w-full px-4 py-2.5 bg-surface-raised border border-border rounded-2xl text-xs font-semibold text-primary"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-bold text-primary block mb-1">Term</label>
                  <select
                    name="term"
                    className="w-full px-3 py-2.5 bg-surface-raised border border-border rounded-2xl text-xs font-semibold text-primary"
                  >
                    <option value="Periodic Assessment 1">Periodic Assessment 1 (PA-1)</option>
                    <option value="Term 1 Half-Yearly">Term 1 Half-Yearly</option>
                    <option value="Periodic Assessment 2">Periodic Assessment 2 (PA-2)</option>
                    <option value="Annual Pre-Board">Annual Pre-Board</option>
                  </select>
                </div>
                <div>
                  <label className="text-xs font-bold text-primary block mb-1">Academic Year</label>
                  <select
                    name="academicYearId"
                    className="w-full px-3 py-2.5 bg-surface-raised border border-border rounded-2xl text-xs font-semibold text-primary"
                  >
                    {academicYears.map((y) => (
                      <option key={y.id} value={y.id}>
                        {y.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-bold text-primary block mb-1">Start Date</label>
                  <input
                    type="date"
                    name="startDate"
                    required
                    className="w-full px-3 py-2.5 bg-surface-raised border border-border rounded-2xl text-xs font-semibold text-primary"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-primary block mb-1">End Date</label>
                  <input
                    type="date"
                    name="endDate"
                    required
                    className="w-full px-3 py-2.5 bg-surface-raised border border-border rounded-2xl text-xs font-semibold text-primary"
                  />
                </div>
              </div>

              <div className="pt-4 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setShowCreateExamModal(false)}
                  className="px-4 py-2 rounded-2xl bg-surface-raised text-secondary font-bold text-xs"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-lg bg-accent text-on-accent font-bold text-xs hover:brightness-95 transition"
                >
                  Save Exam
                </button>
              </div>
            </form>
          </motion.div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL 2: ADD SUBJECT TO DATE SHEET                                       */}
      {/* ========================================================================= */}
      {showAddSubjectModal && selectedExam && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-backdrop">
          <motion.div
            initial={{ scale: 0.98, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className="w-full max-w-lg bg-surface rounded-3xl p-6 sm:p-8 shadow-float space-y-6"
          >
            <div className="flex items-center justify-between pb-4 border-b border-border">
              <div>
                <h3 className="text-lg font-bold text-primary">Schedule Subject in Date Sheet</h3>
                <p className="text-xs text-muted">{selectedExam.name}</p>
              </div>
              <button
                onClick={() => setShowAddSubjectModal(false)}
                className="w-8 h-8 rounded-full bg-surface-raised flex items-center justify-center text-muted hover:text-primary"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const form = e.currentTarget;
                const formData = new FormData(form);
                try {
                  await addExamSubjectMutation.mutateAsync({ examId: selectedExam.id, data: {
                    classId: formData.get('classId') as string,
                    subjectId: formData.get('subjectId') as string,
                    examDate: formData.get('examDate') as string,
                    startTime: formData.get('startTime') as string,
                    endTime: formData.get('endTime') as string,
                    maxMarks: Number(formData.get('maxMarks') || 100),
                    passMarks: Number(formData.get('passMarks') || 33),
                    roomNumber: (formData.get('roomNumber') as string) || 'Hall 1',
                  } });
                  setShowAddSubjectModal(false);
                  showToast('Subject schedule added to date sheet!');
                } catch (err: any) {
                  showToast(err.response?.data?.error?.message || 'Failed to schedule subject.', 'error');
                }
              }}
              className="space-y-4"
            >
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-bold text-primary block mb-1">Class</label>
                  <select
                    name="classId"
                    className="w-full px-3 py-2.5 bg-surface-raised border border-border rounded-2xl text-xs font-semibold text-primary"
                  >
                    {classes.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-xs font-bold text-primary block mb-1">Subject</label>
                  <select
                    name="subjectId"
                    className="w-full px-3 py-2.5 bg-surface-raised border border-border rounded-2xl text-xs font-semibold text-primary"
                  >
                    {subjects.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name} ({s.code})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="text-xs font-bold text-primary block mb-1">Exam Date</label>
                <input
                  type="date"
                  name="examDate"
                  required
                  className="w-full px-3 py-2.5 bg-surface-raised border border-border rounded-2xl text-xs font-semibold text-primary"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-bold text-primary block mb-1">Start Time</label>
                  <input
                    type="time"
                    name="startTime"
                    defaultValue="09:00"
                    required
                    className="w-full px-3 py-2.5 bg-surface-raised border border-border rounded-2xl text-xs font-semibold text-primary"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-primary block mb-1">End Time</label>
                  <input
                    type="time"
                    name="endTime"
                    defaultValue="12:00"
                    required
                    className="w-full px-3 py-2.5 bg-surface-raised border border-border rounded-2xl text-xs font-semibold text-primary"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-4">
                <div>
                  <label className="text-xs font-bold text-primary block mb-1">Max Marks</label>
                  <input
                    type="number"
                    name="maxMarks"
                    defaultValue={100}
                    className="w-full px-3 py-2.5 bg-surface-raised border border-border rounded-2xl text-xs font-semibold text-primary"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-primary block mb-1">Pass Marks</label>
                  <input
                    type="number"
                    name="passMarks"
                    defaultValue={33}
                    className="w-full px-3 py-2.5 bg-surface-raised border border-border rounded-2xl text-xs font-semibold text-primary"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-primary block mb-1">Room / Hall</label>
                  <input
                    type="text"
                    name="roomNumber"
                    defaultValue="Exam Hall A"
                    className="w-full px-3 py-2.5 bg-surface-raised border border-border rounded-2xl text-xs font-semibold text-primary"
                  />
                </div>
              </div>

              <div className="pt-4 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setShowAddSubjectModal(false)}
                  className="px-4 py-2 rounded-2xl bg-surface-raised text-secondary font-bold text-xs"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-lg bg-accent text-on-accent font-bold text-xs hover:brightness-95 transition"
                >
                  Add to Schedule
                </button>
              </div>
            </form>
          </motion.div>
        </div>
      )}
    </div>
  );
};

export default ExamsPage;
