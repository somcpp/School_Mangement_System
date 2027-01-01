/** What each kind of notification is called, and its icon and colour. */
import { BellRing, BookOpen, CalendarCheck, CircleAlert, Megaphone, Wallet, type LucideIcon } from 'lucide-react';
import type { Tone } from '../../../lib/tones';
import type { NotificationItem, NotificationType } from '../../../types';

export type Kind = 'study' | 'attendance' | 'fees' | 'notices' | 'urgent' | 'other';

export const KINDS: Record<Kind, { name: string; icon: LucideIcon; tone: Tone }> = {
  urgent: { name: 'Urgent', icon: CircleAlert, tone: 'risk' },
  study: { name: 'Lessons and exams', icon: BookOpen, tone: 'violet' },
  attendance: { name: 'Attendance', icon: CalendarCheck, tone: 'leaf' },
  fees: { name: 'Fees', icon: Wallet, tone: 'amber' },
  notices: { name: 'Notices', icon: Megaphone, tone: 'sky' },
  other: { name: 'Everything else', icon: BellRing, tone: 'second' },
};

const KIND_OF: Partial<Record<NotificationType, Kind>> = {
  ACADEMIC: 'study',
  ATTENDANCE: 'attendance',
  FEE: 'fees',
  ANNOUNCEMENT: 'notices',
  ALERT: 'urgent',
  WARNING: 'urgent',
};

export const kindOf = (n: NotificationItem): Kind => KIND_OF[n.type] ?? 'other';
