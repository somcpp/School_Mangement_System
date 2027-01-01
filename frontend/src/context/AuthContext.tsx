/**
 * @file AuthContext.tsx
 * @description Global Authentication & Tenant State Context for React.
 */

import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { api } from '../lib/api';
import { SESSION_ENDED, session } from '../lib/session';

export type UserRole = 'SUPER_ADMIN' | 'SCHOOL_ADMIN' | 'TEACHER' | 'STUDENT' | 'PARENT';

export interface UserSchool {
  id: string;
  name: string;
  code: string;
  status: string;
  logoUrl?: string | null;
}

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  avatarUrl?: string | null;
  school?: UserSchool | null;
  studentProfile?: {
    id: string;
    admissionNo: string;
    enrollments?: {
      classId: string;
      sectionId: string;
      rollNumber?: string | null;
      class: { id: string; name: string };
      section: { id: string; name: string };
      academicYear?: { id: string; name: string } | null;
    }[];
  } | null;
  teacherProfile?: { id: string; employeeId: string; designation?: string | null } | null;
}

export interface RegisterSchoolInput {
  schoolName: string;
  schoolCode: string;
  schoolEmail: string;
  schoolPhone?: string;
  schoolAddress?: string;
  adminName: string;
  adminEmail: string;
  adminPassword: string;
  plan: 'BASIC' | 'PRO' | 'ENTERPRISE';
  billingCycle: 'MONTHLY' | 'ANNUALLY';
  razorpayOrderId?: string;
  razorpayPaymentId?: string;
  razorpaySignature?: string;
}

interface AuthContextType {
  user: AuthUser | null;
  loading: boolean;
  /** True when the session ran out, so the sign-in page can say why they are there. */
  sessionEnded: boolean;
  login: (email: string, password: string) => Promise<AuthUser>;
  registerSchool: (payload: RegisterSchoolInput) => Promise<AuthUser>;
  logout: () => Promise<void>;
  /** Updates the name or photo shown in the app after the server has saved it. */
  updateUser: (change: Partial<AuthUser>) => void;
}

const toUser = (profile: AuthUser): AuthUser => ({
  id: profile.id,
  name: profile.name,
  email: profile.email,
  role: profile.role,
  avatarUrl: profile.avatarUrl,
  school: profile.school,
  studentProfile: profile.studentProfile,
  teacherProfile: profile.teacherProfile,
});

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const queryClient = useQueryClient();
  const [user, setUser] = useState<AuthUser | null>(() => session.readUser<AuthUser>());
  // Nobody signed in last time means there is nothing to check
  const [loading, setLoading] = useState(() => session.readUser() !== null);
  const [sessionEnded, setSessionEnded] = useState(false);

  /** Everything one person loaded is gone before the next person signs in. */
  const forget = useCallback(() => {
    session.clear();
    queryClient.clear();
    setUser(null);
  }, [queryClient]);

  const remember = useCallback((next: AuthUser) => {
    session.saveUser(next);
    setUser(next);
    setSessionEnded(false);
  }, []);

  useEffect(() => {
    const onEnded = () => {
      forget();
      setSessionEnded(true);
    };
    window.addEventListener(SESSION_ENDED, onEnded);
    return () => window.removeEventListener(SESSION_ENDED, onEnded);
  }, [forget]);

  // Check who is signed in when the app opens
  useEffect(() => {
    if (!session.readUser()) return;
    api
      .get('/auth/me')
      .then((res) => remember(toUser(res.data.data)))
      .catch(() => {
        // A refused session is handled by SESSION_ENDED. With no connection, keep the saved person
        // and let each screen show its own error.
      })
      .finally(() => setLoading(false));
  }, [remember]);

  const login = async (email: string, password: string): Promise<AuthUser> => {
    const res = await api.post('/auth/login', { email, password });
    const { user: signedIn, accessToken } = res.data.data;
    queryClient.clear();
    session.token = accessToken;
    // The sign-in answer has no class or staff details; /auth/me does
    const me = await api.get('/auth/me').catch(() => null);
    const next = me ? toUser(me.data.data) : (signedIn as AuthUser);
    remember(next);
    return next;
  };

  const registerSchool = async (payload: RegisterSchoolInput): Promise<AuthUser> => {
    const res = await api.post('/auth/register-school', payload);
    const { user: registered, accessToken } = res.data.data;
    queryClient.clear();
    session.token = accessToken;
    remember(registered);
    return registered;
  };

  const logout = async () => {
    await api.post('/auth/logout').catch(() => undefined);
    forget();
    setSessionEnded(false);
  };

  const updateUser = (change: Partial<AuthUser>) => {
    if (user) remember({ ...user, ...change });
  };

  return (
    <AuthContext.Provider value={{ user, loading, sessionEnded, login, registerSchool, logout, updateUser }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
