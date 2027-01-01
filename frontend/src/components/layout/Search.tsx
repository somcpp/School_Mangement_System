/**
 * @file Search.tsx
 * @description Finds pages, and for staff real students and teachers. Opens with Ctrl K.
 */
import React, { useState } from 'react';
import * as Radix from '@radix-ui/react-dialog';
import { Search as SearchIcon } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { usePeopleSearch } from '../../hooks/usePeopleSearch';
import { errorMessage } from '../../lib/api';
import { pagesFor } from '../../lib/navigation';
import { cn } from '../../lib/utils';
import { Avatar } from '../ui';

interface Result {
  key: string;
  group: 'Pages' | 'Students' | 'Teachers';
  title: string;
  detail?: string;
  icon: React.ReactNode;
  to: string;
}

export const Search: React.FC<{ open: boolean; onClose: () => void }> = ({ open, onClose }) => (
  <Radix.Root open={open} onOpenChange={(next) => !next && onClose()}>
    <Radix.Portal>
      <Radix.Overlay className="fixed inset-0 z-40 bg-backdrop" />
      <Radix.Content
        aria-describedby={undefined}
        className="fixed inset-x-3 top-[10vh] z-50 mx-auto max-w-lg overflow-hidden rounded-3xl bg-surface shadow-float focus:outline-none"
      >
        <Radix.Title className="sr-only">Search</Radix.Title>
        <SearchBox onClose={onClose} />
      </Radix.Content>
    </Radix.Portal>
  </Radix.Root>
);

const SearchBox: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [text, setText] = useState('');
  const [active, setActive] = useState(0);
  const people = usePeopleSearch(text, user?.role);
  const typed = text.trim().toLowerCase();
  const searchingPeople = people.canSearch && typed.length >= 2;

  const results: Result[] = [
    ...pagesFor(user!.role)
      .filter((p) => `${p.name} ${p.words ?? ''}`.toLowerCase().includes(typed))
      .map((p) => ({ key: p.to, group: 'Pages' as const, title: p.name, icon: <p.icon className="size-4.5" />, to: p.to })),
    ...(searchingPeople && people.data
      ? [
          ...people.data.students.map((s) => ({
            key: s.id,
            group: 'Students' as const,
            title: s.name ?? '',
            detail: [s.class, s.section, s.admissionNo].filter((x) => x && x !== '—').join(', '),
            icon: <Avatar name={s.name ?? ''} src={s.avatarUrl} size={32} />,
            to: `/students?find=${encodeURIComponent(s.admissionNo)}`,
          })),
          ...people.data.teachers.map((t) => ({
            key: t.id,
            group: 'Teachers' as const,
            title: t.name,
            detail: [t.designation, t.employeeId].filter(Boolean).join(', '),
            icon: <Avatar name={t.name} src={t.avatarUrl} size={32} />,
            to: `/teachers?find=${encodeURIComponent(t.employeeId)}`,
          })),
        ]
      : []),
  ];
  const current = Math.min(active, results.length - 1);

  const open = (result: Result | undefined) => {
    if (!result) return;
    onClose();
    navigate(result.to);
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    const step = e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0;
    if (step && results.length) {
      e.preventDefault();
      setActive((current + step + results.length) % results.length);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      open(results[current]);
    }
  };

  return (
    <>
      <div className="flex items-center gap-3 border-b border-border px-4.5">
        <SearchIcon className="size-4.5 shrink-0 text-muted" aria-hidden />
        <input
          autoFocus
          role="combobox"
          aria-expanded
          aria-controls="search-results"
          aria-activedescendant={results[current] ? `found-${results[current].key}` : undefined}
          aria-label="Search"
          placeholder={people.canSearch ? 'Find a student, teacher or page' : 'Find a page'}
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            setActive(0);
          }}
          onKeyDown={onKeyDown}
          className="h-14 w-full bg-transparent text-base outline-none"
        />
      </div>
      <div id="search-results" role="listbox" aria-label="Results" className="max-h-[56vh] overflow-y-auto p-2">
        {results.map((r, i) => (
          <React.Fragment key={r.key}>
            {r.group !== results[i - 1]?.group && (
              <p role="presentation" className="px-3 pt-2 pb-1 text-xs text-muted">
                {r.group}
              </p>
            )}
            <div
              id={`found-${r.key}`}
              role="option"
              aria-selected={i === current}
              onPointerMove={() => i !== current && setActive(i)}
              onClick={() => open(r)}
              className={cn('flex cursor-pointer items-center gap-3 rounded-xl px-3 py-2', i === current && 'bg-second-soft')}
            >
              <span className="grid size-8 shrink-0 place-items-center text-muted">{r.icon}</span>
              <span className="min-w-0">
                <b className="block truncate text-sm">{r.title}</b>
                {r.detail && <span className="block truncate text-xs text-muted">{r.detail}</span>}
              </span>
            </div>
          </React.Fragment>
        ))}
        {searchingPeople && people.isError && (
          <p role="alert" className="px-3 py-2 text-xs text-risk">
            {errorMessage(people.error)}
          </p>
        )}
        {results.length === 0 && !people.isError && (
          <p role="status" className="px-3 py-8 text-center text-muted">
            {searchingPeople && people.waiting ? 'Searching' : `Nothing found for "${text.trim()}"`}
          </p>
        )}
      </div>
    </>
  );
};
