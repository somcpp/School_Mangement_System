import { Prisma } from '@prisma/client';
import { describe, expect, it, vi } from 'vitest';

vi.mock('../../db/prisma.js', () => ({ prisma: {} }));

import { averageOf } from './class-results.js';

const mark = (marks: string, outOf: string) => ({ marks: new Prisma.Decimal(marks), outOf: new Prisma.Decimal(outOf) });

describe('averageOf', () => {
  it('is null, not zero, when there are no marks', () => {
    expect(averageOf([])).toBeNull();
  });
  it('keeps a real zero', () => {
    expect(averageOf([mark('0', '80')])).toBe(0);
  });
  it('weighs papers by what they are out of, with one decimal', () => {
    expect(averageOf([mark('40', '40'), mark('40', '80')])).toBe(66.7);
    expect(averageOf([mark('33.10', '100'), mark('33.20', '100')])).toBe(33.2);
  });
});
