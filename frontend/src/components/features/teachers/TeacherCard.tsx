/**
 * @file TeacherCard.tsx
 * @description One teacher in the directory, in the colour of their subject. The whole card opens their page.
 */
import React from 'react';
import { Mail, Phone } from 'lucide-react';
import { Link } from 'react-router-dom';
import { subjectLook } from '../../../lib/tones';
import type { Teacher } from '../../../types';
import { Avatar, Pill } from '../../ui';

const short = (name: string) => name.replace(/^Class /, '');

export const TeacherCard: React.FC<{ teacher: Teacher }> = ({ teacher: t }) => {
  const subjects = [...new Set(t.assigned.map((a) => a.subject))];
  const classes = [...new Set(t.assigned.map((a) => short(a.class)))];
  const { tone, icon: Icon } = subjectLook(subjects[0]);
  const contact = 'relative z-10 flex min-w-0 items-center gap-2 hover:underline';
  return (
    <li
      data-tone={subjects.length ? tone : 'second'}
      className="relative flex flex-col overflow-hidden rounded-3xl bg-surface transition duration-200 focus-within:ring-2 focus-within:ring-strong hover:-translate-y-0.5"
    >
      <div className="flex items-center gap-3 bg-tone-soft px-4 py-3.5">
        <Avatar name={t.name} src={t.avatarUrl} size={44} />
        <div className="min-w-0 flex-1">
          <h3 className="truncate text-sm font-bold">
            <Link to={`/teachers/${t.id}`} className="after:absolute after:inset-0 focus-visible:outline-none">
              {t.name}
            </Link>
          </h3>
          <p className="truncate text-xs text-tone-ink">{subjects.join(', ') || 'No subject yet'}</p>
        </div>
        <Icon className="size-5 shrink-0 text-tone-ink" aria-hidden />
      </div>
      <div className="grid flex-1 content-start gap-1.5 px-4 py-3.5 text-xs">
        {t.phone && (
          <a href={`tel:${t.phone}`} className={contact}>
            <Phone className="size-3.5 shrink-0 text-muted" aria-hidden />
            {t.phone}
          </a>
        )}
        <a href={`mailto:${t.email}`} className={contact}>
          <Mail className="size-3.5 shrink-0 text-muted" aria-hidden />
          <span className="truncate">{t.email}</span>
        </a>
      </div>
      <p className="flex items-center justify-between gap-2 border-t border-border px-4 py-2.5 text-xs">
        {t.status !== 'ACTIVE' ? (
          <Pill tone="risk">{t.status === 'SUSPENDED' ? 'Suspended' : 'Inactive'}</Pill>
        ) : (
          <span className="truncate text-muted">{classes.length ? `Class ${classes.join(', ')}` : 'No class yet'}</span>
        )}
        <b className="shrink-0 text-heading">{t.lessonsAWeek} {t.lessonsAWeek === 1 ? 'lesson' : 'lessons'}</b>
      </p>
    </li>
  );
};
