/** Attendance. Staff take registers; students and parents see one person's year. */
import React from 'react';
import { useAuth } from '../context/AuthContext';
import { OneStudentAttendance, StaffAttendance } from '../components/features/attendance';
import { WithChild } from '../components/features/parents/WithChild';

export const AttendancePage: React.FC = () => {
  const { user } = useAuth();
  if (user?.role === 'PARENT') return <WithChild>{(child) => <OneStudentAttendance studentId={child.id} name={child.firstName} />}</WithChild>;
  if (user?.role === 'STUDENT') return <OneStudentAttendance studentId={user.studentProfile?.id ?? ''} />;
  return <StaffAttendance />;
};

export default AttendancePage;
