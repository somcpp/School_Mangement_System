/**
 * @file navigation.ts
 * @description Every page inside the app, who can open it, and what each role calls it.
 * The menus, the page guard, the top bar title and the search all read this list.
 * A page that isn't built yet isn't here (docs/PRODUCT.md).
 */
import {
  BarChart3, Bell, BookOpen, Building2, CalendarCheck, CalendarDays, CircleUser, ClipboardList, Clock,
  CreditCard, GraduationCap, House, Layers, Megaphone, NotebookPen, Users, Wallet, type LucideIcon,
} from 'lucide-react';
import type { UserRole } from '../context/AuthContext';

export interface NavItem {
  to: string;
  name: string;
  icon: LucideIcon;
  /** Other words people may type when looking for the page. */
  words?: string;
}

const PAGES = {
  home: { to: '/dashboard', name: 'Home', icon: House, words: 'dashboard today' },
  attendance: { to: '/attendance', name: 'Attendance', icon: CalendarCheck, words: 'register roll call present absent' },
  timetable: { to: '/timetable', name: 'Timetable', icon: Clock, words: 'periods schedule lessons' },
  students: { to: '/students', name: 'Students', icon: Users, words: 'admission' },
  teachers: { to: '/teachers', name: 'Teachers', icon: GraduationCap, words: 'staff faculty' },
  classes: { to: '/academics', name: 'Classes', icon: Layers, words: 'sections subjects academics' },
  exams: { to: '/exams', name: 'Exams', icon: ClipboardList, words: 'marks results date sheet tests' },
  fees: { to: '/finance', name: 'Fees', icon: Wallet, words: 'payment invoice receipt dues' },
  notices: { to: '/announcements', name: 'Notices', icon: Megaphone, words: 'announcement circular' },
  calendar: { to: '/calendar', name: 'Calendar', icon: CalendarDays, words: 'events holidays' },
  reports: { to: '/reports', name: 'Reports', icon: BarChart3, words: 'download csv export' },
  subjects: { to: '/my-subjects', name: 'Subjects', icon: BookOpen, words: 'notes teacher lessons' },
  homework: { to: '/homework', name: 'Homework', icon: NotebookPen, words: 'assignments notes worksheet' },
} satisfies Record<string, NavItem>;

const P = PAGES;

/** In the order people use them: the first four sit at the bottom of a phone. */
const MENUS: Record<UserRole, NavItem[]> = {
  SUPER_ADMIN: [
    { to: '/admin/dashboard', name: 'Home', icon: House, words: 'dashboard platform' },
    { to: '/admin/schools', name: 'Schools', icon: Building2 },
    { to: '/admin/subscriptions', name: 'Plans', icon: CreditCard, words: 'subscriptions billing' },
    P.reports,
  ],
  SCHOOL_ADMIN: [P.home, P.attendance, P.timetable, P.students, P.teachers, P.classes, P.exams, P.fees, P.notices, P.calendar, P.reports],
  // Students moves inside My classes when that page is rebuilt (step 4 of the plan)
  TEACHER: [P.home, P.attendance, P.timetable, { ...P.classes, name: 'My classes' }, P.homework, P.students, P.exams, P.notices, P.calendar],
  STUDENT: [P.home, P.subjects, P.timetable, P.homework, { ...P.exams, name: 'Results' }, P.attendance, P.notices, P.calendar, P.fees],
  PARENT: [P.home, P.attendance, P.homework, { ...P.exams, name: 'Results' }, P.fees, P.timetable, P.notices, P.calendar],
};

/** Pages everyone has, reached from the top bar and not the menu. */
const PERSONAL: NavItem[] = [
  { to: '/notifications', name: 'Notifications', icon: Bell, words: 'alerts' },
  { to: '/profile', name: 'Profile', icon: CircleUser, words: 'account password photo' },
];

export const menuFor = (role: UserRole): NavItem[] => MENUS[role] ?? [];
export const pagesFor = (role: UserRole): NavItem[] => [...menuFor(role), ...PERSONAL];
export const homeFor = (role: UserRole): string => menuFor(role)[0]?.to ?? '/profile';

/** The page a path belongs to, or nothing when this role can't open it. */
export const pageFor = (role: UserRole, path: string): NavItem | undefined =>
  pagesFor(role).find((p) => path === p.to || path.startsWith(`${p.to}/`));

export const ROLE_NAMES: Record<UserRole, string> = {
  SUPER_ADMIN: 'Platform admin',
  SCHOOL_ADMIN: 'School admin',
  TEACHER: 'Teacher',
  STUDENT: 'Student',
  PARENT: 'Parent',
};
