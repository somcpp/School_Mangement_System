/**
 * @file AnnouncementsPage.tsx
 * @description Notices. The one that matters most leads, the rest follow by date. Staff can filter
 * by who a notice was for and write new ones; the school office can change or delete them.
 */
import React, { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { CalendarDays, Plus, Search } from 'lucide-react';
import { AUDIENCES, NoticeDialog, NoticeList, PRIORITIES, leadOf, readersOf } from '../components/features/announcements';
import { Columns, Head, Hero, HeroFact, MeterRow, Month, Tile, type DayMark } from '../components/show';
import { Button, Empty, ErrorNote, Loading, Panel, Tabs } from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { useAnnouncements, useExams } from '../hooks';
import { dayKey, daysUntil, fromToday, longDay } from '../lib/dates';
import { EVENT_LOOK } from '../lib/tones';
import type { Announcement, AudienceType } from '../types';

type Filter = AudienceType | 'ANY' | 'MINE';

export const AnnouncementsPage: React.FC = () => {
  const { user } = useAuth();
  const isAdmin = user?.role === 'SCHOOL_ADMIN';
  const isStaff = isAdmin || user?.role === 'TEACHER';
  const [asked] = useSearchParams();
  const query = useAnnouncements();
  const exams = useExams();
  const [filter, setFilter] = useState<Filter>('ANY');
  const [text, setText] = useState('');
  const [day, setDay] = useState<string>();
  const [dialog, setDialog] = useState<{ notice?: Announcement } | null>(() => (isStaff && asked.has('new') ? {} : null));

  if (query.isError) return <ErrorNote error={query.error} what="the notices" onRetry={() => void query.refetch()} />;
  const notices = query.data;
  if (!notices) {
    return (
      <Panel>
        <Loading rows={8} />
      </Panel>
    );
  }

  const inFilter = (n: Announcement, f: Filter) => f === 'ANY' || (f === 'MINE' ? n.author?.id === user?.id : n.targetAudience === f);
  const filters = (['ANY', 'ALL', 'TEACHERS', 'STUDENTS', 'PARENTS', 'CLASS', 'MINE'] as Filter[]).filter(
    (f) => f === 'ANY' || (f === 'MINE' ? !isAdmin : true) && notices.some((n) => inFilter(n, f))
  );
  const words = text.trim().toLowerCase();
  const looking = Boolean(words || day || filter !== 'ANY');
  const found = notices.filter(
    (n) => inFilter(n, filter) && (!day || dayKey(n.createdAt) === day) && `${n.title} ${n.content}`.toLowerCase().includes(words)
  );
  const lead = looking ? undefined : leadOf(notices);
  const rest = found.filter((n) => n.id !== lead?.id);
  const nextExam = exams.data?.filter((e) => daysUntil(e.startDate) >= 0).sort((a, b) => a.startDate.localeCompare(b.startDate))[0];

  const marks: Record<string, DayMark> = {};
  for (const n of notices) marks[dayKey(n.createdAt)] = { dot: true, label: n.title };
  const readers = Object.entries(
    notices.reduce<Record<string, number>>((all, n) => ({ ...all, [readersOf(n)]: (all[readersOf(n)] ?? 0) + 1 }), {})
  ).sort((a, b) => b[1] - a[1]);

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center gap-3">
        {isStaff && filters.length > 2 && (
          <Tabs
            label="Who the notices are for"
            value={filter}
            onChange={setFilter}
            options={filters.map((f) => ({ value: f, label: f === 'ANY' ? 'All' : f === 'MINE' ? 'Written by me' : AUDIENCES[f] }))}
            className="bg-surface"
          />
        )}
        <label className="relative w-full sm:w-64">
          <span className="sr-only">Search notices</span>
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted" aria-hidden />
          <input
            type="search"
            placeholder="Search notices"
            value={text}
            onChange={(e) => setText(e.target.value)}
            className="h-9 w-full rounded-lg bg-surface pr-3 pl-9 text-sm"
          />
        </label>
        {isStaff && (
          <Button className="sm:ml-auto" onClick={() => setDialog({})}>
            <Plus aria-hidden />
            Write a notice
          </Button>
        )}
      </div>

      <Columns
        side={
          <>
            <Panel>
              <Month marks={marks} selected={day} onPick={(d) => setDay(d === day ? undefined : d)} start={day?.slice(0, 7) ?? (notices[0] && dayKey(notices[0].createdAt).slice(0, 7))} />
              <p className="mt-3 text-xs text-muted">A dot is a day with a notice. Choose one to see it.</p>
            </Panel>
            {isAdmin && readers.length > 1 && (
              <Panel>
                <Head title="Who they were for" />
                <div className="grid gap-3">
                  {readers.slice(0, 5).map(([name, count]) => (
                    <MeterRow key={name} label={name} value={(count / notices.length) * 100} end={count} tone="sky" />
                  ))}
                </div>
              </Panel>
            )}
            {nextExam && (
              <Tile to="/calendar" tone={EVENT_LOOK.exam.tone} icon={CalendarDays} label="Next exam" title={nextExam.name} note={`Starts ${longDay(nextExam.startDate)}, ${fromToday(nextExam.startDate)}`} />
            )}
          </>
        }
      >
        {lead && (
          <Hero
            kicker={`${lead.priority === 'NORMAL' || lead.priority === 'LOW' ? 'Newest' : PRIORITIES[lead.priority].name}, ${longDay(lead.createdAt)}`}
            title={lead.title}
            aside={isStaff ? <HeroFact label="Sent to" value={readersOf(lead)} note={lead.author && `by ${lead.author.name}`} /> : undefined}
            actions={
              isAdmin && (
                <Button variant="deep" onClick={() => setDialog({ notice: lead })}>
                  Change it
                </Button>
              )
            }
          >
            <p className="max-w-[65ch] whitespace-pre-line text-on-deep">{lead.content}</p>
            {!isStaff && lead.author && <p className="mt-2 text-xs">{lead.author.name}</p>}
          </Hero>
        )}
        {(rest.length > 0 || !lead) && (
          <Panel>
            <Head
              title={day ? longDay(day) : looking ? 'Found' : lead ? 'Earlier notices' : 'Notices'}
              note={rest.length > 0 ? `${rest.length} ${rest.length === 1 ? 'notice' : 'notices'}` : undefined}
            />
            {rest.length > 0 ? (
              <NoticeList notices={rest} showReaders={isStaff} onEdit={isAdmin ? (notice) => setDialog({ notice }) : undefined} />
            ) : looking ? (
              <Empty
                title="No notice matches"
                action={
                  <Button
                    variant="second"
                    onClick={() => {
                      setFilter('ANY');
                      setText('');
                      setDay(undefined);
                    }}
                  >
                    Show all
                  </Button>
                }
              />
            ) : (
              <Empty title="No notices yet">{isStaff ? 'Write the first one. The people it is for see it straight away.' : 'When the school has something to tell you, it shows here.'}</Empty>
            )}
          </Panel>
        )}
      </Columns>
      {dialog && <NoticeDialog notice={dialog.notice} onClose={() => setDialog(null)} />}
    </>
  );
};

export default AnnouncementsPage;
