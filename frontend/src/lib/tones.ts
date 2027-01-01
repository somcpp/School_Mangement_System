/**
 * @file tones.ts
 * @description Which colour and icon belongs to what, so a subject or a kind of thing looks the
 * same on every screen. The colours themselves are in index.css ([data-tone]).
 */
import {
  Atom, BookOpen, BookText, Calculator, Dumbbell, FlaskConical, Globe, Languages, Leaf, Monitor, Music, Palette,
  Presentation, CalendarOff, ClipboardList, PartyPopper, Megaphone, BookOpenCheck, Wallet, type LucideIcon,
} from 'lucide-react';

/** Colours that carry a meaning of their own. The theme's colours and the two statuses are extra. */
export const HUES = ['violet', 'amber', 'leaf', 'sky', 'coral', 'rose'] as const;
export type Hue = (typeof HUES)[number];
export type Tone = Hue | 'accent' | 'second' | 'deep' | 'ok' | 'risk';

/** The colour of a tone inside a chart. */
export const toneColour = (tone: Tone): string =>
  ({ accent: 'var(--accent)', second: 'var(--second)', deep: 'var(--strong)', ok: 'var(--ok)', risk: 'var(--risk)' } as Record<string, string>)[tone] ??
  `var(--hue-${tone})`;

const SUBJECTS: [RegExp, Hue, LucideIcon][] = [
  [/math/i, 'violet', Calculator],
  [/physics/i, 'sky', Atom],
  [/bio/i, 'leaf', Leaf],
  [/social|history|geog|civic|econom/i, 'amber', Globe],
  [/computer|informat|coding/i, 'sky', Monitor],
  [/science|chem/i, 'leaf', FlaskConical],
  [/english/i, 'coral', BookText],
  [/hindi|sanskrit|urdu|french|german|language|tamil|marathi|punjabi|bengali/i, 'rose', Languages],
  [/art|draw/i, 'rose', Palette],
  [/music/i, 'violet', Music],
  [/sport|physical/i, 'leaf', Dumbbell],
];

/** The same subject always gets the same look. An unknown one gets a steady colour from its name. */
export const subjectLook = (name = ''): { tone: Hue; icon: LucideIcon } => {
  const known = SUBJECTS.find(([match]) => match.test(name));
  if (known) return { tone: known[1], icon: known[2] };
  const sum = [...name].reduce((total, letter) => total + letter.charCodeAt(0), 0);
  return { tone: HUES[sum % HUES.length], icon: BookOpen };
};

/** Things on the calendar. */
export const EVENT_LOOK = {
  exam: { tone: 'violet', icon: ClipboardList, name: 'Exams' },
  event: { tone: 'coral', icon: PartyPopper, name: 'Events' },
  holiday: { tone: 'leaf', icon: CalendarOff, name: 'Holidays' },
  meeting: { tone: 'amber', icon: Presentation, name: 'Meetings' },
  notice: { tone: 'sky', icon: Megaphone, name: 'Notices' },
  homework: { tone: 'accent', icon: BookOpenCheck, name: 'Homework' },
  fee: { tone: 'leaf', icon: Wallet, name: 'Fees' },
} satisfies Record<string, { tone: Tone; icon: LucideIcon; name: string }>;
