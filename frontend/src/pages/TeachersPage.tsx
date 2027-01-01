/**
 * @file TeachersPage.tsx
 * @description The list of teachers, with a drawer for one and a form to add another.
 */

import React, { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Plus } from 'lucide-react';
import { useTeachers } from '../hooks';
import {
  TeacherFilters,
  TeacherGrid,
  AddTeacherModal,
  TeacherProfileDrawer,
} from '../components/features/teachers';
import { Button, ErrorNote, PageHeader } from '../components/ui';
import type { Teacher } from '../types';


export const TeachersPage: React.FC = () => {
  // Search in the top bar opens this page with ?find=<employee id>
  const find = useSearchParams()[0].get('find') ?? '';
  const [search, setSearch] = useState(find);
  const [selectedDept, setSelectedDept] = useState('ALL');
  const [showAddModal, setShowAddModal] = useState(false);
  const [selectedTeacher, setSelectedTeacher] = useState<Teacher | null>(null);

  // TanStack Query Hook
  const teachersQuery = useTeachers();
  const { isLoading } = teachersQuery;
  const teachers = useMemo(() => teachersQuery.data ?? [], [teachersQuery.data]);

  useEffect(() => {
    if (!find) return;
    setSearch(find);
    setSelectedTeacher(teachers.find((t) => t.employeeId === find) ?? null);
  }, [find, teachers]);

  const filteredTeachers = useMemo(() => {
    return teachers.filter((t) => {
      const matchQuery =
        t.name.toLowerCase().includes(search.toLowerCase()) ||
        t.email.toLowerCase().includes(search.toLowerCase()) ||
        t.employeeId.toLowerCase().includes(search.toLowerCase()) ||
        t.subjects.some((s) => s.toLowerCase().includes(search.toLowerCase()));
      // No department field in the data model: match the filter against assigned subjects
      const matchDept =
        selectedDept === 'ALL' ||
        t.department === selectedDept ||
        t.subjects.some((s) => s.toLowerCase().includes(selectedDept.toLowerCase()));
      return matchQuery && matchDept;
    });
  }, [teachers, search, selectedDept]);

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-12">
      <PageHeader
        actions={
          <Button onClick={() => setShowAddModal(true)}>
            <Plus aria-hidden />
            Add teacher
          </Button>
        }
      >
        Everyone who teaches, and what they take.
      </PageHeader>

      {/* Filters & Search */}
      <TeacherFilters
        search={search}
        onSearchChange={setSearch}
        selectedDept={selectedDept}
        onDeptChange={setSelectedDept}
      />

      {teachersQuery.isError && (
        <ErrorNote error={teachersQuery.error} what="teachers" onRetry={teachersQuery.refetch} />
      )}

      {/* Teachers Grid */}
      <TeacherGrid
        teachers={filteredTeachers}
        onSelectTeacher={setSelectedTeacher}
        isLoading={isLoading}
      />

      {/* Add Teacher Modal */}
      <AddTeacherModal
        isOpen={showAddModal}
        onClose={() => setShowAddModal(false)}
        nextEmployeeId={`TCH-${String(teachers.length + 1).padStart(3, '0')}`}
      />

      {/* Teacher Profile Drawer */}
      <TeacherProfileDrawer
        teacher={selectedTeacher}
        onClose={() => setSelectedTeacher(null)}
      />
    </div>
  );
};

export default TeachersPage;
