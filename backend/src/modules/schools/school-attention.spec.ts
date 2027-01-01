import { describe, expect, it } from 'vitest';
import { schoolConcern } from './school-attention.js';

const now = new Date('2027-01-04T05:00:00Z');
const school = { status: 'ACTIVE' as const, students: 100, maxStudents: 500, planEndsAt: new Date('2027-12-01') };

describe('schoolConcern', () => {
  it('leaves a healthy school alone', () => {
    expect(schoolConcern(school, now)).toBeNull();
  });

  it('puts an ended plan before one that ends soon', () => {
    const ended = schoolConcern({ ...school, planEndsAt: new Date('2027-01-01') }, now)!;
    const ending = schoolConcern({ ...school, planEndsAt: new Date('2027-01-10') }, now)!;
    expect([ended.kind, ending.kind]).toEqual(['PLAN_ENDED', 'PLAN_ENDING']);
    expect(ended.rank).toBeLessThan(ending.rank);
  });

  it('warns at nine tenths of the student limit, never below zero places', () => {
    expect(schoolConcern({ ...school, students: 449 }, now)).toBeNull();
    expect(schoolConcern({ ...school, students: 450 }, now)).toMatchObject({ kind: 'NEAR_LIMIT', placesLeft: 50 });
    expect(schoolConcern({ ...school, students: 510 }, now)).toMatchObject({ placesLeft: 0 });
  });

  it('gives a suspended school one reason only', () => {
    expect(schoolConcern({ ...school, status: 'SUSPENDED', planEndsAt: new Date('2026-01-01') }, now)!.kind).toBe('SUSPENDED');
  });
});
