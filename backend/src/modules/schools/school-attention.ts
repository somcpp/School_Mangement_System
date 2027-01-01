/**
 * @file school-attention.ts
 * @description Why the platform admin should look at a school: the plan has ended or ends soon,
 * the school is suspended, or it is close to its student limit. One reason each, the worst first.
 */
import type { SchoolStatus } from '@prisma/client';

export const PLAN_WARNING_DAYS = 14;
export const LIMIT_WARNING = 0.9;
const DAY = 86_400_000;

export type Concern =
  | { kind: 'PLAN_ENDED' | 'PLAN_ENDING'; rank: number; date: Date }
  | { kind: 'SUSPENDED'; rank: number }
  | { kind: 'NEAR_LIMIT'; rank: number; placesLeft: number };

export const schoolConcern = (
  school: { status: SchoolStatus; students: number; maxStudents: number; planEndsAt: Date | null },
  now = new Date()
): Concern | null => {
  const { planEndsAt } = school;
  if (school.status === 'SUSPENDED') return { kind: 'SUSPENDED', rank: 3 };
  if (planEndsAt && planEndsAt < now) return { kind: 'PLAN_ENDED', rank: 0, date: planEndsAt };
  if (planEndsAt && planEndsAt.getTime() - now.getTime() <= PLAN_WARNING_DAYS * DAY) {
    return { kind: 'PLAN_ENDING', rank: 1, date: planEndsAt };
  }
  if (school.students >= school.maxStudents * LIMIT_WARNING) {
    return { kind: 'NEAR_LIMIT', rank: 2, placesLeft: Math.max(0, school.maxStudents - school.students) };
  }
  return null;
};
