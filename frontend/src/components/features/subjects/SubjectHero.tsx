/** The top of a subject's page: what it is, who teaches it, when it is next and what is due. */
import React from 'react';
import { Link } from 'react-router-dom';
import { ChevronLeft } from 'lucide-react';
import type { MySubject } from '../../../types';
import { clock } from '../../../lib/schoolDay';
import { subjectLook } from '../../../lib/tones';
import { cn } from '../../../lib/utils';
import { Hero, HeroFact, IconDot } from '../../show';
import { Button } from '../../ui';
import { dueLabel, type HomeworkItem } from '../homework';
import type { NextLesson } from './subject';

/** Every other subject one click away, on the same tab. */
export const SubjectSwitch: React.FC<{ subjects: MySubject[]; current: string; search: string }> = ({ subjects, current, search }) => (
  <nav aria-label="Subjects" className="-mx-1 mb-4 flex items-center gap-1.5 overflow-x-auto px-1 py-1">
    <Link to="/my-subjects" className="flex h-10 shrink-0 items-center gap-1 rounded-xl pr-3 pl-1.5 text-sm font-semibold text-muted hover:bg-surface hover:text-primary">
      <ChevronLeft className="size-4" aria-hidden /> All
    </Link>
    {subjects.map((s) => {
      const look = subjectLook(s.name);
      const here = s.id === current;
      return (
        <Link
          key={s.id}
          to={`/my-subjects/${s.id}${search}`}
          aria-current={here ? 'page' : undefined}
          data-tone={look.tone}
          className={cn(
            'flex h-10 shrink-0 items-center gap-2 rounded-xl px-2 text-sm font-semibold transition-colors',
            here ? 'bg-tone-soft pr-3.5 text-tone-ink' : 'text-muted hover:bg-surface hover:text-primary'
          )}
        >
          <IconDot icon={look.icon} tone={look.tone} square size={26} />
          {s.name}
        </Link>
      );
    })}
  </nav>
);

interface SubjectHeroProps {
  subject: MySubject;
  className: string;
  next: NextLesson | null;
  open: HomeworkItem[];
  onOpen: (id: string) => void;
}

export const SubjectHero: React.FC<SubjectHeroProps> = ({ subject, className, next, open, onOpen }) => {
  const look = subjectLook(subject.name);
  const due = open.find((h) => h.status === 'PENDING') ?? open[0];
  return (
    <Hero
      kicker={`${className}${subject.weeklyPeriods ? `, ${subject.weeklyPeriods} lessons a week` : ''}`}
      title={
        <span className="flex items-center gap-3">
          <IconDot icon={look.icon} tone={look.tone} square size={44} />
          {subject.name}
        </span>
      }
      actions={
        due && (
          <Button variant="accent" onClick={() => onOpen(due.id)} className="max-w-full">
            <span className="truncate">Hand in {due.title}</span>
          </Button>
        )
      }
      aside={
        next ? (
          <HeroFact
            label={next.on ? 'On now' : 'Next lesson'}
            value={`${next.on ? 'Until' : next.when} ${clock(next.on ? next.entry.endTime : next.entry.startTime)}`}
            note={next.entry.roomNumber ?? undefined}
          />
        ) : (
          <HeroFact label="Next lesson" value="Not set" note="No lessons on the timetable" />
        )
      }
    >
      <span className="mt-2 block">
        {subject.teacher ? `With ${subject.teacher.name}. ` : 'No teacher yet. '}
        {due ? `${open.length} to do, ${dueLabel(due).toLowerCase()}.` : 'No homework to do.'}
      </span>
    </Hero>
  );
};
