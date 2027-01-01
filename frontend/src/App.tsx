/**
 * @file App.tsx
 * @description Every route. Pages load when first opened, and each role reaches only its own
 * pages (src/lib/navigation.ts). The server checks again, so this is for clarity, not safety.
 */
import React, { lazy, Suspense } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import axios from 'axios';
import { MotionConfig } from 'framer-motion';
import { BrowserRouter, Navigate, Outlet, Route, Routes, useLocation } from 'react-router-dom';
import { AppLayout } from './components/layout/AppLayout';
import { Loading, Toaster } from './components/ui';
import { AuthProvider, useAuth } from './context/AuthContext';
import { NotificationProvider } from './context/NotificationContext';
import { SocketProvider } from './context/SocketContext';
import { ThemeProvider } from './context/ThemeContext';
import { homeFor, pageFor } from './lib/navigation';
import { LoginPage } from './pages/LoginPage';

const LandingPage = lazy(() => import('./pages/LandingPage'));
const DashboardPage = lazy(() => import('./pages/DashboardPage'));
const StudentsPage = lazy(() => import('./pages/StudentsPage'));
const TeachersPage = lazy(() => import('./pages/TeachersPage'));
const TeacherPage = lazy(() => import('./pages/TeacherPage'));
const AttendancePage = lazy(() => import('./pages/AttendancePage'));
const FinancePage = lazy(() => import('./pages/FinancePage'));
const AcademicsPage = lazy(() => import('./pages/AcademicsPage'));
const TimetablePage = lazy(() => import('./pages/TimetablePage'));
const AnnouncementsPage = lazy(() => import('./pages/AnnouncementsPage'));
const CalendarPage = lazy(() => import('./pages/CalendarPage'));
const SuperAdminPage = lazy(() => import('./pages/SuperAdminPage'));
const ProfilePage = lazy(() => import('./pages/ProfilePage'));
const StudentSubjectsPage = lazy(() => import('./pages/StudentSubjectsPage'));
const SubjectClassroomPage = lazy(() => import('./pages/SubjectClassroomPage'));
const HomeworkPage = lazy(() => import('./pages/HomeworkPage'));
const ExamsPage = lazy(() => import('./pages/ExamsPage'));
const NotificationsPage = lazy(() => import('./pages/NotificationsPage'));
const ReportsPage = lazy(() => import('./pages/ReportsPage'));

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      refetchOnWindowFocus: false,
      // Trying again helps with a lost connection, not with an answer of "no"
      retry: (count, error) => count < 1 && !(axios.isAxiosError(error) && error.response && error.response.status < 500),
    },
  },
});

const Waiting: React.FC = () => (
  <div className="mx-auto max-w-sm px-4 pt-[30vh]">
    <Loading rows={3} />
  </div>
);

/** Signed-in people only, and only on pages their role has. */
export const PageGuard: React.FC = () => {
  const { user, loading } = useAuth();
  const { pathname, search } = useLocation();
  if (loading) return <Waiting />;
  if (!user) return <Navigate to="/login" replace state={{ from: pathname + search }} />;
  if (!pageFor(user.role, pathname)) return <Navigate to={homeFor(user.role)} replace />;
  return <Outlet />;
};

/** Unknown addresses go home, or to the public page when nobody is signed in. */
const Elsewhere: React.FC = () => {
  const { user, loading } = useAuth();
  if (loading) return <Waiting />;
  return <Navigate to={user ? homeFor(user.role) : '/'} replace />;
};

export function App() {
  return (
    <MotionConfig transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }} reducedMotion="user">
      <ThemeProvider>
        <QueryClientProvider client={queryClient}>
          <AuthProvider>
            <SocketProvider>
              <NotificationProvider>
                <BrowserRouter>
                  <Suspense fallback={<Waiting />}>
                    <Routes>
                      <Route path="/" element={<LandingPage />} />
                      <Route path="/login" element={<LoginPage />} />

                      <Route element={<PageGuard />}>
                        <Route element={<AppLayout />}>
                          <Route path="/dashboard" element={<DashboardPage />} />
                          <Route path="/my-subjects" element={<StudentSubjectsPage />} />
                          <Route path="/my-subjects/:subjectId" element={<SubjectClassroomPage />} />
                          <Route path="/homework" element={<HomeworkPage />} />
                          <Route path="/students" element={<StudentsPage />} />
                          <Route path="/teachers" element={<TeachersPage />} />
                          <Route path="/teachers/:id" element={<TeacherPage />} />
                          <Route path="/academics" element={<AcademicsPage />} />
                          <Route path="/attendance" element={<AttendancePage />} />
                          <Route path="/finance" element={<FinancePage />} />
                          <Route path="/timetable" element={<TimetablePage />} />
                          <Route path="/exams" element={<ExamsPage />} />
                          <Route path="/announcements" element={<AnnouncementsPage />} />
                          <Route path="/calendar" element={<CalendarPage />} />
                          <Route path="/notifications" element={<NotificationsPage />} />
                          <Route path="/reports" element={<ReportsPage />} />
                          <Route path="/profile" element={<ProfilePage />} />
                          <Route path="/admin/dashboard" element={<SuperAdminPage />} />
                          <Route path="/admin/schools" element={<SuperAdminPage />} />
                          <Route path="/admin/subscriptions" element={<SuperAdminPage />} />
                        </Route>
                      </Route>

                      <Route path="*" element={<Elsewhere />} />
                    </Routes>
                  </Suspense>
                </BrowserRouter>
                <Toaster />
              </NotificationProvider>
            </SocketProvider>
          </AuthProvider>
        </QueryClientProvider>
      </ThemeProvider>
    </MotionConfig>
  );
}

export default App;
