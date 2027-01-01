/**
 * @file subject.ts
 * @description Facts about one subject, worked out from the timetable and the results.
 */
import type { StudentResults } from '../../../services/exam.service';
import type { TimetableEntry } from '../../../services/timetable.service';

const WEEK = ['SUNDAY', 'MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY'];
export const dayName = (day: string) => day[0] + day.slice(1).toLowerCase();

export interface NextLesson {
  entry: TimetableEntry;
  /** "Today", "Tomorrow" or the day's name. */
  when: string;
  /** It is on right now. */
  on: boolean;
}

/** The lesson on now, or else the next one in the week. */
export const nextLesson = (entries: TimetableEntry[], now: { day: string; time: string }): NextLesson | null => {
  const today = WEEK.indexOf(now.day);
  for (let ahead = 0; ahead <= 7; ahead++) {
    const day = WEEK[(today + ahead) % 7];
    const entry = entries
      .filter((e) => e.dayOfWeek === day && (ahead > 0 || e.endTime > now.time))
      .sort((a, b) => a.startTime.localeCompare(b.startTime))[0];
    if (entry) {
      const when = ahead === 0 ? 'Today' : ahead === 1 ? 'Tomorrow' : ahead === 7 ? `Next ${dayName(day)}` : dayName(day);
      return { entry, when, on: ahead === 0 && entry.startTime <= now.time };
    }
  }
  return null;
};

/** This subject's published results, oldest first, and its papers ahead. */
export const testsOf = (subject: { code: string; name: string }, tests?: StudentResults) => ({
  results: (tests?.reportCards ?? [])
    .flatMap(({ exam, results }) => results.filter((s) => s.subjectCode === subject.code).map((s) => ({ ...s, exam })))
    .sort((a, b) => a.exam.startDate.localeCompare(b.exam.startDate)),
  upcoming: (tests?.upcoming ?? []).filter((t) => t.subject === subject.name),
});

export type SubjectTests = ReturnType<typeof testsOf>;
