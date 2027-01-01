import { describe, expect, it } from 'vitest';
import type { Announcement } from '../../../types';
import { leadOf, readersOf } from './words';

const notice = (id: string, priority: Announcement['priority'], createdAt: string): Announcement => ({
  id, priority, createdAt, title: id, content: '', targetAudience: 'ALL', targetClassId: null, targetClassName: null, isPublished: true,
});

describe('leadOf', () => {
  it('puts a recent urgent notice before a newer normal one', () => {
    const list = [notice('new', 'NORMAL', '2027-01-04'), notice('urgent', 'URGENT', '2026-12-30'), notice('high', 'HIGH', '2027-01-03')];
    expect(leadOf(list, '2027-01-04')?.id).toBe('urgent');
  });
  it('goes back to the newest once the urgent one is old', () => {
    const list = [notice('new', 'LOW', '2027-01-04'), notice('urgent', 'URGENT', '2026-12-01')];
    expect(leadOf(list, '2027-01-04')?.id).toBe('new');
  });
  it('has nothing to lead with when there are none', () => {
    expect(leadOf([])).toBeUndefined();
  });
});

it('names the class when a notice is for one class', () => {
  expect(readersOf({ ...notice('a', 'NORMAL', '2027-01-04'), targetAudience: 'CLASS', targetClassName: 'Class 10' })).toBe('Class 10');
});
