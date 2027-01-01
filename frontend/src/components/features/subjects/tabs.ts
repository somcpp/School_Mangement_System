/** The tabs of a subject's page, as written in the address (?tab=notes). */
export const SUBJECT_TABS = ['overview', 'homework', 'notes', 'tests', 'lessons'] as const;
export type SubjectTab = (typeof SUBJECT_TABS)[number];

export const tabFrom = (value: string | null): SubjectTab => SUBJECT_TABS.find((t) => t === value) ?? 'overview';
