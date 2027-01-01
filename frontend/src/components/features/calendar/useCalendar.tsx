/**
 * @file useCalendar.tsx
 * @description Everything that belongs on this person's calendar. Families see their own homework
 * and fees, teachers the homework they set, and the school admin the days fees are due.
 */
import { useAuth } from '../../../context/AuthContext';
import { useAnnouncements, useAssignments, useExams, useFeePlans, useSelectedChild, useStudentInvoices } from '../../../hooks';
import { ChildSwitcher } from '../parents/ChildSwitcher';
import { eventsOf, feeEvents, homeworkEvents, type EventKind } from './events';

export const useCalendar = () => {
  const { user } = useAuth();
  const role = user?.role;
  const isParent = role === 'PARENT';
  const kids = useSelectedChild(isParent);
  const studentId = isParent ? kids.selectedChildId : role === 'STUDENT' ? user?.studentProfile?.id : undefined;

  const exams = useExams();
  const notices = useAnnouncements();
  const homework = useAssignments(isParent ? { studentId } : undefined, isParent ? Boolean(studentId) : role === 'STUDENT' || role === 'TEACHER');
  const invoices = useStudentInvoices(studentId);
  const plans = useFeePlans(undefined, role === 'SCHOOL_ADMIN');

  const fees = role === 'SCHOOL_ADMIN' ? plans.data : invoices.data?.map((i) => ({ id: i.id, name: i.feeType, dueDate: i.dueDate }));
  const queries = [exams, notices, homework, invoices, plans, kids.childrenQuery];
  const broken = queries.filter((q) => q.isError);

  return {
    events: [...eventsOf(exams.data, notices.data), ...homeworkEvents(homework.data?.filter((h) => role !== 'TEACHER' || h.teacherId === user?.teacherProfile?.id)), ...feeEvents(fees)].sort((a, b) => a.from.localeCompare(b.from)),
    kinds: (role === 'TEACHER' ? ['exam', 'homework', 'notice'] : role === 'SCHOOL_ADMIN' ? ['exam', 'fee', 'notice'] : ['exam', 'homework', 'fee', 'notice']) as EventKind[],
    loading: queries.some((q) => q.isLoading),
    failed: broken[0] && { error: broken[0].error, retry: () => broken.forEach((q) => void q.refetch()) },
    child: isParent && <ChildSwitcher items={kids.children} selected={kids.selectedChildId} onPick={kids.setSelectedChildId} />,
  };
};
