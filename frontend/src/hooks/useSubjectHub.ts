/**
 * @file useSubjectHub.ts
 * @description Everything a student's subject pages show, loaded together: subjects, homework,
 * notes, tests and the week. The subjects must load; each other part can fail on its own.
 */
import { flatWeek } from '../lib/schoolDay';
import { useAssignments } from './useAssignments';
import { useStudentResults } from './useExams';
import { useNotes } from './useMaterials';
import { useMySubjects } from './useStudentSubjects';
import { useTimetable } from './useTimetable';

export const useSubjectHub = () => {
  const subjects = useMySubjects();
  const sectionId = subjects.data?.enrollment?.sectionId;
  const homework = useAssignments(undefined, Boolean(sectionId));
  const notes = useNotes({}, Boolean(sectionId));
  const tests = useStudentResults(sectionId && subjects.data?.studentId);
  const timetable = useTimetable({ sectionId });
  const parts = [
    { what: 'homework', query: homework },
    { what: 'notes', query: notes },
    { what: 'test results', query: tests },
    { what: 'the timetable', query: timetable },
  ];
  return {
    subjects,
    homework: homework.data ?? [],
    notes: notes.data ?? [],
    tests: tests.data,
    week: flatWeek(timetable.data),
    isLoading: subjects.isLoading || parts.some((p) => p.query.isLoading),
    failed: parts.filter((p) => p.query.isError).map(({ what, query }) => ({ what, error: query.error, retry: () => void query.refetch() })),
  };
};
