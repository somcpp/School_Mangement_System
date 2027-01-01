import { AttendanceStatus } from '@prisma/client';
import { beforeAll, describe, expect, it } from 'vitest';
import { prisma } from '../../src/db/prisma.js';
import { createInvoice, createSchool, type TestSchool } from './fixtures.js';

let school: TestSchool;
let other: TestSchool;

const register = (place: TestSchool['six'], studentId: string, day: string, status: AttendanceStatus) =>
  prisma.attendance.create({
    data: {
      schoolId: school.schoolId,
      academicYearId: school.yearId,
      classId: place.id,
      sectionId: place.sectionId,
      date: new Date(day),
      records: { create: { studentId, status } },
    },
  });

beforeAll(async () => {
  [school, other] = await Promise.all([createSchool(), createSchool()]);
  // Asha: one day in, one half day, one away, and a holiday that doesn't count: 50%
  await register(school.six, school.asha.id, '2026-07-01', 'PRESENT');
  await register(school.six, school.asha.id, '2026-07-02', 'HALF_DAY');
  await register(school.six, school.asha.id, '2026-07-03', 'ABSENT');
  // Ravi was late once, which is in school
  await register(school.seven, school.ravi.id, '2026-07-01', 'LATE');
  await createInvoice(school, school.asha.id);
  await prisma.timetable.create({
    data: {
      schoolId: school.schoolId,
      academicYearId: school.yearId,
      classId: school.six.id,
      sectionId: school.six.sectionId,
      subjectId: school.six.subjectId,
      teacherId: school.teacher.id,
      dayOfWeek: 'MONDAY',
      periodNumber: 1,
      startTime: '09:00',
      endTime: '09:45',
    },
  });
  await prisma.exam.create({
    data: {
      schoolId: school.schoolId,
      academicYearId: school.yearId,
      name: 'Periodic Test 1',
      startDate: new Date('2026-08-01'),
      endDate: new Date('2026-08-05'),
      subjects: {
        create: {
          classId: school.six.id,
          subjectId: school.six.subjectId,
          examDate: new Date('2026-08-01'),
          startTime: '09:00',
          endTime: '10:00',
          maxMarks: 40,
          results: { create: { studentId: school.asha.id, marksObtained: 30 } },
        },
      },
    },
  });
});

describe('student totals', () => {
  it('count attendance the same way everywhere, lowest first', async () => {
    const { body } = await school.admin.api.get('/students/summary');
    expect(body.data).toMatchObject({ total: 2, low: 1, attendance: 62.5 });
    expect(body.data.classes.map((c: { name: string; students: number; low: number }) => [c.name, c.students, c.low])).toEqual([['Class 6', 1, 1], ['Class 7', 1, 0]]);
    expect(body.data.lowest).toEqual([expect.objectContaining({ id: school.asha.id, attendance: 50, class: 'Class 6', section: 'A' })]);

    const detail = await school.admin.api.get(`/students/${school.asha.id}`);
    expect(detail.body.data.stats).toMatchObject({ attendancePercentage: 50, totalAttendanceDays: 3 });
  });

  it('a teacher gets only the classes they take, and families get none', async () => {
    const mine = await school.otherTeacher.api.get('/students/summary');
    expect(mine.body.data).toMatchObject({ total: 1, low: 0, lowest: [], attendance: 100 });
    expect((await school.asha.api.get('/students/summary')).status).toBe(403);
    expect((await school.ashaParent.api.get('/students/summary')).status).toBe(403);
  });

  it('the list can show only low attendance, still inside what the person may see', async () => {
    const ids = async (api: TestSchool['admin']['api']) =>
      (await api.get('/students?low=true')).body.data.map((s: { id: string }) => s.id);
    expect(await ids(school.admin.api)).toEqual([school.asha.id]);
    expect(await ids(school.otherTeacher.api)).toEqual([]);
    expect(await ids(other.admin.api)).toEqual([]);
  });

  it('no records is no percentage, never 100', async () => {
    const { body } = await other.admin.api.get(`/students/${other.asha.id}`);
    expect(body.data.stats.attendancePercentage).toBeNull();
  });
});

describe('one section', () => {
  const path = (place: TestSchool['six']) => `/academics/sections/${place.sectionId}/overview`;

  it('has its roster, teachers, attendance and latest results', async () => {
    const { body } = await school.teacher.api.get(path(school.six));
    expect(body.data).toMatchObject({
      className: 'Class 6',
      attendance: { rate: 50, needed: 75 },
      exam: { name: 'Periodic Test 1', average: 75 },
      subjects: [{ name: 'Maths', teacher: { name: 'teacher' }, lessons: 1, average: 75 }],
      students: [{ id: school.asha.id, attendance: 50, average: 75 }],
    });
    expect(body.data.attendance.days).toHaveLength(3);
  });

  it('is closed to teachers of other classes, families and other schools', async () => {
    expect((await school.otherTeacher.api.get(path(school.six))).status).toBe(403);
    expect((await school.asha.api.get(path(school.six))).status).toBe(403);
    expect((await other.admin.api.get(path(school.six))).status).toBe(404);
  });
});

describe('one teacher', () => {
  it('shows what they teach with the average in their own subject', async () => {
    const { body } = await school.admin.api.get(`/teachers/${school.teacher.id}`);
    expect(body.data).toMatchObject({ lessonsAWeek: 1, students: 1, exam: 'Periodic Test 1' });
    expect(body.data.teaching).toEqual([expect.objectContaining({ className: 'Class 6', section: 'A', subject: 'Maths', lessons: 1, average: 75 })]);

    const list = await school.admin.api.get('/teachers');
    expect(list.body.data.map((t: { name: string; lessonsAWeek: number }) => [t.name, t.lessonsAWeek])).toEqual([['other-teacher', 0], ['teacher', 1]]);
  });

  it('keeps the home address and last sign-in from other teachers, and the page from other schools', async () => {
    await prisma.teacher.update({ where: { id: school.teacher.id }, data: { address: '12 Lake Road' } });
    const path = `/teachers/${school.teacher.id}`;
    expect((await school.otherTeacher.api.get(path)).body.data.address).toBeNull();
    expect((await school.teacher.api.get(path)).body.data.address).toBe('12 Lake Road');
    expect((await other.admin.api.get(path)).status).toBe(404);
    expect((await school.asha.api.get(path)).status).toBe(403);
  });
});
