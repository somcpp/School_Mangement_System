import { beforeAll, describe, expect, it } from 'vitest';
import { createSchool, type TestSchool } from './fixtures.js';

let school: TestSchool;
beforeAll(async () => {
  school = await createSchool();
});

describe('adding a lesson', () => {
  const lesson = (place: TestSchool['six'], startTime: string, endTime: string) => ({
    academicYearId: school.yearId, classId: place.id, sectionId: place.sectionId, subjectId: place.subjectId, teacherId: school.teacher.id,
    dayOfWeek: 'MONDAY', periodNumber: 1, startTime, endTime,
  });

  it('is refused when the class or the teacher is busy, or the times are wrong', async () => {
    const add = async (place: TestSchool['six'], start: string, end: string) =>
      (await school.admin.api.post('/timetable').send(lesson(place, start, end))).status;
    expect(await add(school.six, '08:30', '09:15')).toBeLessThan(300);
    expect(await add(school.six, '09:00', '09:45')).toBe(409); // same class
    expect(await add(school.seven, '08:45', '09:30')).toBe(409); // same teacher
    expect(await add(school.seven, '09:15', '10:00')).toBeLessThan(300); // straight after is fine
    expect(await add(school.seven, '11:00', '10:00')).toBe(400);
  });

  it('is only for admins', async () => {
    for (const who of [school.teacher, school.asha, school.ashaParent]) {
      expect((await who.api.post('/timetable').send(lesson(school.six, '12:00', '12:45'))).status).toBe(403);
    }
  });
});
