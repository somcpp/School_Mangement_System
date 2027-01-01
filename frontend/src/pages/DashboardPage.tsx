/**
 * @file DashboardPage.tsx
 * @description Home. Each role gets its own, built around its first question of the day.
 */

import React from 'react';
import { useAuth } from '../context/AuthContext';
import {
  StudentHome,
  TeacherHome,
  AdminHome,
  ParentHome,
} from '../components/features/dashboard';

export const DashboardPage: React.FC = () => {
  const { user } = useAuth();

  if (!user) return null;

  switch (user.role) {
    case 'STUDENT':
      return <StudentHome user={user} />;
    case 'TEACHER':
      return <TeacherHome />;
    case 'PARENT':
      return <ParentHome />;
    default:
      return <AdminHome />;
  }
};

export default DashboardPage;
