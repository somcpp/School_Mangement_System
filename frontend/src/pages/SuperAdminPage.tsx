/** The platform admin's three pages: home, schools and plans. */
import React from 'react';
import { useLocation } from 'react-router-dom';
import { PlatformHome, PlatformPlans, PlatformSchools } from '../components/features/platform';

export const SuperAdminPage: React.FC = () => {
  const { pathname } = useLocation();
  if (pathname.startsWith('/admin/schools')) return <PlatformSchools />;
  if (pathname.startsWith('/admin/subscriptions')) return <PlatformPlans />;
  return <PlatformHome />;
};

export default SuperAdminPage;
