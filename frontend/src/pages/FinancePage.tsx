/** Fees. The school office runs them, parents pay them, and students can look. */
import React from 'react';
import { ParentFees, SchoolFees, StudentFees } from '../components/features/finance';
import { useAuth } from '../context/AuthContext';

export const FinancePage: React.FC = () => {
  const role = useAuth().user?.role;
  if (role === 'PARENT') return <ParentFees />;
  if (role === 'STUDENT') return <StudentFees />;
  return <SchoolFees />;
};

export default FinancePage;
