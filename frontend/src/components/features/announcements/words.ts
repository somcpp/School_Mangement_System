/** How a notice's importance and readers are named and coloured, and which one leads the page. */
import type { Announcement, AnnouncementPriority, AudienceType } from '../../../types';
import { daysUntil } from '../../../lib/dates';
import type { Tone } from '../../../lib/tones';

export const AUDIENCES: Record<AudienceType, string> = {
  ALL: 'Everyone',
  TEACHERS: 'Teachers',
  STUDENTS: 'Students',
  PARENTS: 'Parents',
  CLASS: 'One class',
};

export const PRIORITIES: Record<AnnouncementPriority, { name: string; tone: Tone; pill: 'risk' | 'accent' | 'quiet' | null }> = {
  URGENT: { name: 'Urgent', tone: 'risk', pill: 'risk' },
  HIGH: { name: 'Important', tone: 'accent', pill: 'accent' },
  NORMAL: { name: 'Normal', tone: 'sky', pill: null },
  LOW: { name: 'For information', tone: 'second', pill: 'quiet' },
};

export const readersOf = (notice: Announcement) => notice.targetClassName ?? AUDIENCES[notice.targetAudience];

const WEIGHT: Record<AnnouncementPriority, number> = { URGENT: 2, HIGH: 1, NORMAL: 0, LOW: 0 };
const LEADS_FOR_DAYS = 14;

/** An urgent or important notice leads for two weeks. After that the newest one does. */
export const leadOf = (notices: Announcement[], today?: string): Announcement | undefined => {
  const recent = notices.filter((n) => WEIGHT[n.priority] > 0 && daysUntil(n.createdAt, today) >= -LEADS_FOR_DAYS);
  const byNewest = (a: Announcement, b: Announcement) => b.createdAt.localeCompare(a.createdAt);
  return recent.sort((a, b) => WEIGHT[b.priority] - WEIGHT[a.priority] || byNewest(a, b))[0] ?? [...notices].sort(byNewest)[0];
};
