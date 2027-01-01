/**
 * @file usePeopleSearch.ts
 * @description Finds students and teachers by name or number while someone types.
 * The server decides who is allowed to appear: a teacher finds only students they teach.
 */
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { studentService, teacherService } from '../services';
import type { UserRole } from '../context/AuthContext';

/** The value once typing has stopped for a moment. */
export const useSettled = (value: string, ms = 250) => {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setSettled(value), ms);
    return () => clearTimeout(timer);
  }, [value, ms]);
  return settled;
};

export const usePeopleSearch = (text: string, role: UserRole | undefined) => {
  const search = useSettled(text.trim());
  const students = role === 'SCHOOL_ADMIN' || role === 'TEACHER';
  const teachers = role === 'SCHOOL_ADMIN';
  const canSearch = students || teachers;

  const query = useQuery({
    queryKey: ['people-search', search],
    enabled: canSearch && search.length >= 2,
    placeholderData: keepPreviousData,
    queryFn: async () => {
      const [s, t] = await Promise.all([
        students ? studentService.getStudents({ search, pageSize: 6 }) : [],
        teachers ? teacherService.getTeachers({ search, pageSize: 4 }) : [],
      ]);
      return { students: s, teachers: t };
    },
  });
  return { ...query, canSearch, waiting: query.isFetching || search !== text.trim() };
};
