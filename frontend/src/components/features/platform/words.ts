/** Names and colours for plans, school status, and why a school needs a look. */
import { Ban, CalendarX2, Hourglass, Users, type LucideIcon } from 'lucide-react';
import type { PlanId, SchoolConcern, SchoolState } from '../../../services';
import { fullDate } from '../../../lib/dates';
import type { Tone } from '../../../lib/tones';

export const PLANS: Record<PlanId, { name: string; tone: Tone }> = {
  FREE: { name: 'Free', tone: 'leaf' },
  BASIC: { name: 'Basic', tone: 'second' },
  PRO: { name: 'Professional', tone: 'deep' },
  ENTERPRISE: { name: 'Enterprise', tone: 'accent' },
};

export const STATES: Record<SchoolState, { name: string; pill: 'ok' | 'accent' | 'risk' }> = {
  ACTIVE: { name: 'Active', pill: 'ok' },
  TRIAL: { name: 'On a trial', pill: 'accent' },
  SUSPENDED: { name: 'Suspended', pill: 'risk' },
  EXPIRED: { name: 'Expired', pill: 'risk' },
};

export const concernText = (c: SchoolConcern): { text: string; icon: LucideIcon; tone: Tone } => {
  if (c.kind === 'PLAN_ENDED') return { text: `Plan ended ${fullDate(c.date)}`, icon: CalendarX2, tone: 'risk' };
  if (c.kind === 'PLAN_ENDING') return { text: `Plan ends ${fullDate(c.date)}`, icon: Hourglass, tone: 'amber' };
  if (c.kind === 'NEAR_LIMIT') {
    const left = c.placesLeft === 0 ? 'No student places left' : `${c.placesLeft} student ${c.placesLeft === 1 ? 'place' : 'places'} left`;
    return { text: left, icon: Users, tone: 'amber' };
  }
  return { text: 'Suspended, nobody there can sign in', icon: Ban, tone: 'risk' };
};
