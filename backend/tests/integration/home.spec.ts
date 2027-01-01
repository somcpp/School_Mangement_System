import { AttendanceStatus } from '@prisma/client';
import { beforeAll, describe, expect, it } from 'vitest';
import { prisma } from '../../src/db/prisma.js';
import { todayInIndia } from '../../src/utils/dates.js';
import { createHomework, createSchool, type TestSchool } from './fixtures.js';

let school: TestSchool;
let other: TestSchool;

const register = (s: TestSchool, place: TestSchool['six'], studentId: string, status: AttendanceStatus) =>
  prisma.attendance.create({
    data: {
      schoolId: s.schoolId,
      academicYearId: s.yearId,
      classId: place.id,
      sectionId: place.sectionId,
      date: todayInIndia(),
      records: { create: { studentId, status } },
    },
  });

beforeAll(async () => {
  [school, other] = await Promise.all([createSchool(), createSchool()]);
  await register(school, school.six, school.asha.id, 'PRESENT');
  // The other school's day must not reach this one
  await register(other, other.six, other.asha.id, 'ABSENT');
  const homework = await createHomework(school, school.six, school.teacher.id);
  await prisma.assignmentSubmission.create({ data: { assignmentId: homework.id, studentId: school.asha.id, content: 'Done', status: 'SUBMITTED' } });
});

describe('the admin home', () => {
  it('counts this school only', async () => {
    const { body } = await school.admin.api.get('/dashboard').expect(200);
    expect(body.data.counts).toEqual({ students: 2, teachers: 2, sections: 2 });
    expect(body.data.attendance).toMatchObject({ rate: 100, absent: 0, taken: 1 });
    expect(body.data.sections.map((s: { className: string; taken: boolean }) => [s.className, s.taken])).toEqual([
      ['Class 6', true],
      ['Class 7', false],
    ]);
  });

  it('is refused to everyone else', async () => {
    for (const person of [school.teacher, school.asha, school.ashaParent]) {
      await person.api.get('/dashboard').expect(403);
    }
  });
});

describe('the teacher home', () => {
  it('shows only the classes they take and the work they owe', async () => {
    const mine = (await school.teacher.api.get('/dashboard/teacher').expect(200)).body.data;
    expect(mine.sections.map((s: { className: string }) => s.className)).toEqual(['Class 6']);
    expect(mine.toCheck).toEqual([expect.objectContaining({ title: 'Practice sheet', count: 1 })]);

    const theirs = (await school.otherTeacher.api.get('/dashboard/teacher').expect(200)).body.data;
    expect(theirs.sections.map((s: { className: string }) => s.className)).toEqual(['Class 7']);
    expect(theirs.toCheck).toEqual([]);
  });

  it('is refused to everyone else', async () => {
    for (const person of [school.admin, school.asha, school.ashaParent]) {
      await person.api.get('/dashboard/teacher').expect(403);
    }
  });
});
