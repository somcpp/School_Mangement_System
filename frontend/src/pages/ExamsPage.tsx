/**
 * @file ExamsPage.tsx
 * @description Exams for staff, results for families.
 */
import React from 'react';
import { FamilyResults, ParentResults, StaffExams } from '../components/features/exams';
import { Empty, Panel } from '../components/ui';
import { useAuth } from '../context/AuthContext';

export const ExamsPage: React.FC = () => {
  const { user } = useAuth();
  if (user?.role === 'PARENT') return <ParentResults />;
  if (user?.role === 'STUDENT') {
    return user.studentProfile ? (
      <FamilyResults studentId={user.studentProfile.id} mine />
    ) : (
      <Panel><Empty title="Your student record is not set up yet">Ask the school office to finish your admission.</Empty></Panel>
    );
  }
  return <StaffExams isAdmin={user?.role !== 'TEACHER'} />;
};

export default ExamsPage;
