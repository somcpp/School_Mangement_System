import { beforeAll, describe, expect, it } from 'vitest';
import { prisma } from '../../src/db/prisma.js';
import { createSchool, type TestSchool } from './fixtures.js';

let school: TestSchool;
let other: TestSchool;
beforeAll(async () => {
  [school, other] = await Promise.all([createSchool(), createSchool()]);
});

const take = (place: TestSchool['six'], studentId: string, date: string, status: string, who = school.admin) =>
  who.api.post('/attendance').send({
    date, academicYearId: school.yearId, classId: place.id, sectionId: place.sectionId, records: [{ studentId, status }],
  });
const overview = async (who: Pick<TestSchool['admin'], 'api'>, date: string) =>
  (await who.api.get('/attendance/overview').query({ date })).body.data;

describe('attendance across classes', () => {
  beforeAll(async () => {
    await take(school.six, school.asha.id, '2026-08-03', 'LATE');
    await take(school.six, school.asha.id, '2026-08-04', 'HALF_DAY');
    await take(school.six, school.asha.id, '2026-08-05', 'ABSENT');
    await take(school.six, school.asha.id, '2026-08-06', 'EXCUSED');
  });

  it('shows an admin every class, and says when a register is not taken', async () => {
    const day = await overview(school.admin, '2026-08-03');
    expect(day.sections.map((s: { taken: boolean; rate: number | null }) => [s.taken, s.rate])).toEqual([[true, 100], [false, null]]);
    expect(day.total).toMatchObject({ taken: 1, sections: 2, late: 1, rate: 100 });
    expect((await overview(school.admin, '2026-07-01')).total.rate).toBeNull();
  });

  it('lists who is below 75%, counting late as in school, half a day as half and excused as no school day', async () => {
    const { low } = await overview(school.admin, '2026-08-06');
    expect(low).toEqual([expect.objectContaining({ id: school.asha.id, rate: 50, className: 'Class 6 A' })]);
    const history = (await school.asha.api.get(`/attendance/student/${school.asha.id}`)).body.data;
    expect(history.summary).toMatchObject({ totalDays: 3, presentDays: 1.5, percentage: 50 });
    const home = (await school.ashaParent.api.get(`/parent/dashboard?studentId=${school.asha.id}`)).body.data;
    expect(home.attendance).toMatchObject({ percentage: 50, meets75PercentThreshold: false });
  });

  it('shows a teacher only the classes they take', async () => {
    const day = await overview(school.otherTeacher, '2026-08-06');
    expect(day.sections.map((s: { id: string }) => s.id)).toEqual([school.seven.sectionId]);
    expect(day.low).toEqual([]);
    expect((await school.teacher.api.get(`/attendance/sections/${school.six.sectionId}/days`)).body.data).toHaveLength(4);
    expect((await school.otherTeacher.api.get(`/attendance/sections/${school.six.sectionId}/days`)).status).toBe(403);
  });

  it('is closed to students, parents and other schools', async () => {
    for (const who of [school.asha, school.ashaParent]) {
      expect((await who.api.get('/attendance/overview?date=2026-08-03')).status).toBe(403);
      expect((await who.api.get(`/attendance/sections/${school.six.sectionId}/days`)).status).toBe(403);
    }
    expect((await other.admin.api.get(`/attendance/sections/${school.six.sectionId}/days`)).status).toBe(404);
    expect((await overview(other.admin, '2026-08-03')).total.taken).toBe(0);
  });

  it('has no percentage for a student with no records', async () => {
    const { summary } = (await school.ravi.api.get(`/attendance/student/${school.ravi.id}`)).body.data;
    expect(summary).toMatchObject({ totalDays: 0, percentage: null });
  });
});

describe('a register', () => {
  const sheet = async (date: string) =>
    (await school.admin.api.get('/attendance').query({ date, classId: school.six.id, sectionId: school.six.sectionId })).body.data;

  it('marks nobody until it is taken, and a second save replaces the first', async () => {
    expect((await sheet('2026-08-10')).students[0].status).toBeNull();
    await take(school.six, school.asha.id, '2026-08-10', 'ABSENT');
    await take(school.six, school.asha.id, '2026-08-10', 'PRESENT');
    expect((await sheet('2026-08-10')).students[0].status).toBe('PRESENT');
    expect(await prisma.attendanceRecord.count({ where: { studentId: school.asha.id, attendance: { date: new Date('2026-08-10') } } })).toBe(1);
  });

  it('cannot be taken for a day that has not come', async () => {
    expect((await take(school.six, school.asha.id, '2099-08-10', 'PRESENT')).status).toBe(400);
  });
});

describe('what a parent sees', () => {
  it('only results the school has published, and the class of each child', async () => {
    const exam = await prisma.exam.create({
      data: {
        schoolId: school.schoolId, academicYearId: school.yearId, name: 'Test', status: 'COMPLETED',
        startDate: new Date('2026-07-01'), endDate: new Date('2026-07-02'),
        subjects: {
          create: {
            classId: school.six.id, subjectId: school.six.subjectId, examDate: new Date('2026-07-01'), startTime: '09:00', endTime: '10:00',
            results: { create: { studentId: school.asha.id, marksObtained: 70 } },
          },
        },
      },
    });
    const results = async () => (await school.ashaParent.api.get(`/parent/dashboard?studentId=${school.asha.id}`)).body.data.latestResults;
    expect(await results()).toEqual([]);
    await prisma.exam.update({ where: { id: exam.id }, data: { status: 'PUBLISHED' } });
    expect(await results()).toHaveLength(1);

    const [child] = (await school.ashaParent.api.get('/parent/children')).body.data;
    expect(child.enrollment).toMatchObject({ sectionId: school.six.sectionId, class: { name: 'Class 6' } });
  });
});
