/**
 * @file StudentsPage.tsx
 * @description The list of students, with a drawer for one and a form to admit another.
 */

import React, { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Plus } from 'lucide-react';
import { useStudents, useMyClasses } from '../hooks';
import {
  StudentFilters,
  StudentTable,
  StudentAdmissionModal,
  StudentProfileDrawer,
} from '../components/features/students';
import { Button, ErrorNote, PageHeader } from '../components/ui';
import { useAuth } from '../context/AuthContext';
import type { Student } from '../types';


export const StudentsPage: React.FC = () => {
  const { user } = useAuth();
  // Search in the top bar opens this page with ?find=<admission number>
  const [params, setParams] = useSearchParams();
  const find = params.get('find') ?? '';
  const [searchTerm, setSearchTerm] = useState(find);
  const [selectedClass, setSelectedClass] = useState('ALL');
  const [selectedStudent, setSelectedStudent] = useState<Student | null>(null);
  const [showAdmissionModal, setShowAdmissionModal] = useState(false);

  // TanStack Query Hooks
  const studentsQuery = useStudents(find ? { search: find } : undefined);
  const { isLoading } = studentsQuery;
  const { data: classesList = [] } = useMyClasses();
  const students = useMemo(() => studentsQuery.data ?? [], [studentsQuery.data]);

  useEffect(() => {
    setSearchTerm(find);
    setSelectedStudent((find && studentsQuery.data?.find((s) => s.admissionNo === find)) || null);
  }, [find, studentsQuery.data]);

  const search = (text: string) => {
    if (find) setParams({}, { replace: true });
    setSearchTerm(text);
  };

  // Filter students by search term and selected class
  const filteredStudents = useMemo(() => {
    return students.filter((s) => {
      const name = s.name || `${s.firstName || ''} ${s.lastName || ''}`;
      const admissionNo = s.admissionNo || '';
      const rollNo = s.rollNo || '';
      const matchesSearch =
        name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        admissionNo.toLowerCase().includes(searchTerm.toLowerCase()) ||
        rollNo.includes(searchTerm);
      const matchesClass = selectedClass === 'ALL' || s.class.includes(selectedClass);
      return matchesSearch && matchesClass;
    });
  }, [students, searchTerm, selectedClass]);

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-12">
      <PageHeader
        actions={
          user?.role === 'SCHOOL_ADMIN' && (
            <Button onClick={() => setShowAdmissionModal(true)}>
              <Plus aria-hidden />
              Admit student
            </Button>
          )
        }
      >
        {user?.role === 'TEACHER' ? 'Everyone in the classes you teach.' : 'Everyone admitted to the school.'}
      </PageHeader>

      {/* Filter Bar */}
      <StudentFilters
        searchTerm={searchTerm}
        onSearchChange={search}
        selectedClass={selectedClass}
        onClassChange={setSelectedClass}
        classes={classesList}
      />

      {studentsQuery.isError && (
        <ErrorNote error={studentsQuery.error} what="students" onRetry={studentsQuery.refetch} />
      )}

      {/* Roster Table */}
      <StudentTable
        students={filteredStudents}
        onSelectStudent={setSelectedStudent}
        isLoading={isLoading}
      />

      {/* Admission Modal */}
      <StudentAdmissionModal
        isOpen={showAdmissionModal}
        onClose={() => setShowAdmissionModal(false)}
        nextRollNumber={students.length + 1}
      />

      {/* Student Profile Drawer */}
      <StudentProfileDrawer
        student={selectedStudent}
        onClose={() => setSelectedStudent(null)}
      />
    </div>
  );
};

export default StudentsPage;
