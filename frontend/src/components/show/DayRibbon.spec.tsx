import { render, screen, within } from '@testing-library/react';
import { BookText } from 'lucide-react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest';
import type { DaySlot } from '../../lib/schoolDay';
import { DayRibbon } from './DayRibbon';

const slots: DaySlot[] = [
  { id: 'a', kind: 'lesson', title: 'English', start: '09:15', end: '10:00' },
  { id: 'b', kind: 'break', title: 'Break', start: '10:00', end: '10:15' },
  { id: 'c', kind: 'lesson', title: 'Hindi', start: '10:15', end: '11:00' },
];
const show = (live?: boolean) =>
  render(
    <MemoryRouter>
      <DayRibbon
        slots={slots}
        live={live}
        label="Today's lessons"
        look={(s) => ({ title: s.title, lines: ['Room 1'], tone: 'coral', icon: BookText, to: `/s/${s.id}`, badge: s.id === 'c' ? 'Due' : undefined })}
      />
    </MemoryRouter>
  );

describe('the day ribbon', () => {
  beforeEach(() => void vi.useFakeTimers({ now: new Date('2027-01-04T10:35:00+05:30') }));
  afterEach(() => void vi.useRealTimers());

  it('marks the lesson that is on, with the time left, and opens it', () => {
    show();
    const now = screen.getAllByRole('listitem').find((li) => li.getAttribute('aria-current') === 'time')!;
    expect(within(now).getByText('25 min left')).toBeTruthy();
    expect(within(now).getByRole('link', { name: /Hindi/ }).getAttribute('href')).toBe('/s/c');
    expect(within(now).getByText('Due')).toBeTruthy();
    expect(screen.getByText('Over')).toBeTruthy();
  });

  it('shows another day without a lesson being on or over', () => {
    show(false);
    expect(screen.queryByText(/min left/)).toBeNull();
    expect(screen.queryByText('Over')).toBeNull();
  });
});
