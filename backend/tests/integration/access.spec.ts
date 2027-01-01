import { randomUUID } from 'crypto';
import { beforeAll, describe, expect, it } from 'vitest';
import { prisma } from '../../src/db/prisma.js';
import { as, createHomework, createInvoice, createPerson, createSchool, type TestSchool } from './fixtures.js';

let school: TestSchool;
let other: TestSchool;
beforeAll(async () => {
  [school, other] = await Promise.all([createSchool(), createSchool()]);
});

const createPaper = async (target: TestSchool, place: TestSchool['six']) => {
  const exam = await prisma.exam.create({
    data: {
      schoolId: target.schoolId,
      academicYearId: target.yearId,
      name: 'Mid-term',
      startDate: new Date('2026-09-01'),
      endDate: new Date('2026-09-10'),
      subjects: {
        create: { classId: place.id, subjectId: place.subjectId, examDate: new Date('2026-09-02'), startTime: '09:00', endTime: '12:00' },
      },
    },
    include: { subjects: true },
  });
  return { examId: exam.id, paperId: exam.subjects[0].id };
};

describe('visitors', () => {
  it.each([
    '/students', '/teachers', '/attendance', '/exams', '/timetable', '/assignments', '/materials', '/announcements', '/notifications',
    '/finance/invoices', '/finance/summary', '/reports/fees', '/academics/classes', '/parent/dashboard', '/schools',
    `/uploads/files/${randomUUID()}`,
  ])('must sign in to open %s', async (path) => {
    expect((await as().get(path)).status).toBe(401);
  });
});

describe('each role stays inside its own area', () => {
  // Who may open each address. Everyone else gets 403.
  const areas: [string, string[]][] = [
    ['/students', ['admin', 'teacher']],
    ['/teachers', ['admin', 'teacher']],
    ['/finance/summary', ['admin']],
    ['/finance/overview', ['admin']],
    ['/finance/structures', ['admin']],
    ['/finance/invoices', ['admin', 'asha', 'ashaParent']],
    ['/reports/fees', ['admin']],
    ['/parent/children', ['ashaParent']],
    ['/academics/my-subjects', ['asha']],
    ['/schools', []],
    ['/uploads/config', []],
  ];
  it.each(areas)('%s', async (path, allowed) => {
    for (const role of ['admin', 'teacher', 'asha', 'ashaParent'] as const) {
      const { status } = await school[role].api.get(path);
      expect([role, status]).toEqual([role, allowed.includes(role) ? 200 : 403]);
    }
  });

  it('only the platform admin manages schools, and must name one to look inside it', async () => {
    const platform = await createPerson('SUPER_ADMIN', null, 'platform');
    expect((await platform.api.get('/schools')).status).toBe(200);
    expect((await platform.api.get('/students')).status).toBe(400);
    expect((await platform.api.get('/students').set('x-school-id', school.schoolId)).body.data).toHaveLength(2);
  });
});

describe('finding a student', () => {
  const find = async (who: TestSchool['admin'], search: string) =>
    (await who.api.get('/students').query({ search })).body.data.map((s: { id: string }) => s.id);

  it('matches a full name, a part of one, or an admission number', async () => {
    const { firstName, lastName, admissionNo } = await prisma.student.findUniqueOrThrow({ where: { id: school.asha.id } });
    for (const words of [`${firstName} ${lastName}`, `${lastName} ${firstName}`, firstName.slice(0, 3).toUpperCase(), admissionNo]) {
      expect([words, await find(school.admin, words)]).toEqual([words, expect.arrayContaining([school.asha.id])]);
    }
    expect(await find(school.admin, `${firstName} nobody`)).toEqual([]);
  });

  it('a teacher finds only students they teach', async () => {
    expect(await find(school.teacher, 'asha')).toEqual([school.asha.id]);
    expect(await find(school.teacher, 'ravi')).toEqual([]);
  });
});

describe('two schools', () => {
  it('an admin sees only their own people and bills', async () => {
    await Promise.all([createInvoice(school, school.asha.id), createInvoice(other, other.asha.id)]);
    const students = await school.admin.api.get('/students').set('x-school-id', other.schoolId);
    expect(students.body.data.map((s: { id: string }) => s.id).sort()).toEqual([school.asha.id, school.ravi.id].sort());
    const bills = await school.admin.api.get(`/finance/invoices?studentId=${other.asha.id}`);
    expect(bills.body.data).toEqual([]);
  });

  it("records from another school can't be opened", async () => {
    const [{ examId }, homework] = await Promise.all([
      createPaper(other, other.six),
      createHomework(other, other.six, other.teacher.id),
    ]);
    for (const path of [
      `/students/${other.asha.id}`,
      `/teachers/${other.teacher.id}`,
      `/academics/classes/${other.six.id}`,
      `/exams/${examId}`,
      `/exams/${examId}/report-card/${other.asha.id}`,
      `/assignments/${homework.id}`,
      `/attendance/student/${other.asha.id}`,
    ]) {
      expect([path, (await school.admin.api.get(path)).status]).toEqual([path, 404]);
    }
  });

  it("ids from another school can't be used in new records", async () => {
    const { examId } = await createPaper(school, school.six);
    const mine = { academicYearId: school.yearId, classId: school.six.id, sectionId: school.six.sectionId, subjectId: school.six.subjectId };
    const record = { studentId: school.asha.id, status: 'PRESENT' };
    const student = { admissionNo: 'X1', firstName: 'New', lastName: 'Student', dateOfBirth: '2014-01-01', ...mine };
    const homework = { title: 'Sheet', description: 'Questions', dueDate: '2027-06-01', ...mine };
    const period = { dayOfWeek: 'MONDAY', periodNumber: 1, startTime: '09:00', endTime: '09:45', ...mine };

    const attempts: [string, object][] = [
      ['/students', { ...student, academicYearId: other.yearId }],
      ['/students', { ...student, classId: other.six.id }],
      ['/students', { ...student, sectionId: other.six.sectionId }],
      ['/students', { ...student, sectionId: school.seven.sectionId }], // a section of another class
      ['/students', { ...student, parentId: other.ashaParent.id }],
      ['/academics/sections', { classId: other.six.id, name: 'B' }],
      ['/academics/classes/assign-subject', { classId: school.six.id, subjectId: other.six.subjectId }],
      ['/academics/classes/assign-subject', { classId: school.six.id, subjectId: school.six.subjectId, teacherId: other.teacher.id }],
      ['/attendance', { date: '2026-09-01', ...mine, records: [{ ...record, studentId: other.asha.id }] }],
      ['/attendance', { date: '2026-09-01', ...mine, records: [{ ...record, studentId: school.ravi.id }] }], // not in this class
      ['/attendance', { date: '2026-09-01', ...mine, academicYearId: other.yearId, records: [record] }],
      ['/timetable', { ...period, teacherId: other.teacher.id }],
      ['/timetable', { ...period, subjectId: other.six.subjectId }],
      ['/assignments', { ...homework, subjectId: other.six.subjectId }],
      ['/assignments', { ...homework, sectionId: other.six.sectionId }],
      ['/announcements', { title: 'Hello', content: 'Hello class', targetAudience: 'CLASS', targetClassId: other.six.id }],
      [`/exams/${examId}/subjects`, { classId: other.six.id, subjectId: school.six.subjectId, examDate: '2026-09-02', startTime: '09:00', endTime: '10:00' }],
      ['/exams', { academicYearId: other.yearId, name: 'Finals', startDate: '2027-03-01', endDate: '2027-03-10' }],
      ['/finance/structures', { academicYearId: school.yearId, classId: other.six.id, name: 'Fee', items: [{ name: 'Tuition', amount: 10 }] }],
      ['/notifications', { title: 'Hello', message: 'Hello', targetUserId: other.asha.userId }],
    ];
    for (const [path, body] of attempts) {
      const { status } = await school.admin.api.post(path).send(body);
      expect([path, body, [400, 404].includes(status) ? 'refused' : status]).toEqual([path, body, 'refused']);
    }
    const move = await school.admin.api.patch(`/students/${school.asha.id}`).send({ parentId: other.ashaParent.id });
    expect([400, 404]).toContain(move.status);
  });
});

describe('teachers', () => {
  it('see only the students they teach, without fee details', async () => {
    const { body } = await school.teacher.api.get('/students');
    expect(body.data.map((s: { id: string }) => s.id)).toEqual([school.asha.id]);
    expect(body.data[0].feeBalance).toBeNull();
    expect((await school.teacher.api.get(`/students/${school.ravi.id}`)).status).toBe(404);
  });

  it('can list just the classes and subjects they take', async () => {
    const { body } = await school.teacher.api.get('/academics/classes?mine=true');
    expect(body.data.map((c: { id: string }) => c.id)).toEqual([school.six.id]);
    expect(body.data[0].classSubjects.map((s: { subjectId: string }) => s.subjectId)).toEqual([school.six.subjectId]);
    expect((await school.admin.api.get('/academics/classes?mine=true')).body.data).toHaveLength(2);
  });

  it('take attendance only for their class', async () => {
    const register = (place: TestSchool['six'], studentId: string) => ({
      date: '2026-09-03',
      academicYearId: school.yearId,
      classId: place.id,
      sectionId: place.sectionId,
      records: [{ studentId, status: 'PRESENT' }],
    });
    const mine = await school.teacher.api.post('/attendance').send(register(school.six, school.asha.id));
    expect(mine.status).toBeLessThan(300);
    expect((await school.teacher.api.post('/attendance').send(register(school.seven, school.ravi.id))).status).toBe(403);
  });

  it('enter marks only for their subject', async () => {
    const [mine, theirs] = await Promise.all([createPaper(school, school.six), createPaper(school, school.seven)]);
    const marks = (examSubjectId: string, studentId: string) => ({ examSubjectId, marks: [{ studentId, marksObtained: 70 }] });
    const send = (body: object) => school.teacher.api.post('/exams/marks').send(body);
    expect((await send(marks(mine.paperId, school.asha.id))).status).toBeLessThan(300);
    expect((await send(marks(theirs.paperId, school.ravi.id))).status).toBe(403);
    expect((await send(marks(mine.paperId, school.ravi.id))).status).toBe(400); // not in this class
  });
});

describe('homework', () => {
  const hand = (person: TestSchool['asha'], id: string, body: object = { content: 'Done' }) =>
    person.api.post(`/assignments/${id}/submit`).send(body);

  it('teachers set it only for their classes, and an admin sets it for the subject teacher', async () => {
    const sheet = (place: TestSchool['six']) => ({
      classId: place.id, sectionId: place.sectionId, subjectId: place.subjectId,
      title: 'Sheet', description: 'Questions 1 to 5', dueDate: '2027-06-01',
    });
    expect((await school.teacher.api.post('/assignments').send(sheet(school.six))).status).toBe(201);
    expect((await school.teacher.api.post('/assignments').send(sheet(school.seven))).status).toBe(403);
    const { dueDate } = (await school.teacher.api.post('/assignments').send(sheet(school.six))).body.data;
    expect(dueDate).toBe('2027-06-01T18:29:00.000Z'); // the end of that day in India
    const byAdmin = await school.admin.api.post('/assignments').send(sheet(school.seven));
    expect(byAdmin.status).toBe(201);
    expect(byAdmin.body.data.teacherId).toBe(school.otherTeacher.id);
  });

  it('families see only homework for their own section, with only their own work', async () => {
    const [six, seven] = await Promise.all([
      createHomework(school, school.six, school.teacher.id),
      createHomework(school, school.seven, school.otherTeacher.id),
    ]);
    await hand(school.asha, six.id);
    for (const person of [school.asha, school.ashaParent]) {
      const list = await person.api.get(`/assignments?classId=${school.seven.id}`);
      const ids = list.body.data.map((a: { id: string }) => a.id);
      expect(ids).toContain(six.id);
      expect(ids).not.toContain(seven.id);
      expect((await person.api.get(`/assignments/${seven.id}`)).status).toBe(404);
      const { submissions } = (await person.api.get(`/assignments/${six.id}`)).body.data;
      expect(submissions.map((s: { studentId: string }) => s.studentId)).toEqual([school.asha.id]);
      expect((await person.api.get(`/assignments/${six.id}`)).body.data.missing).toBeUndefined();
      expect((await person.api.get(`/assignments?studentId=${school.ravi.id}`)).body.data).toEqual([]);
    }
    expect((await school.teacher.api.get(`/assignments/${seven.id}`)).status).toBe(404);
  });

  it('is handed in by the class, marked by its teacher, and then closed', async () => {
    const homework = await createHomework(school, school.six, school.teacher.id);
    expect((await hand(school.ravi, homework.id)).status).toBe(404);
    expect((await hand(school.asha, homework.id, { attachmentUrl: 'javascript:alert(1)' })).status).toBe(400);
    const missing = async () =>
      (await school.teacher.api.get(`/assignments/${homework.id}`)).body.data.missing.map((s: { id: string }) => s.id);
    expect(await missing()).toEqual([school.asha.id]);
    const { body } = await hand(school.asha, homework.id);
    expect(await missing()).toEqual([]);

    const grade = (person: { api: TestSchool['admin']['api'] }) =>
      person.api.post(`/assignments/submissions/${body.data.id}/grade`).send({ marksObtained: 90 });
    expect((await grade(school.otherTeacher)).status).toBe(403);
    expect((await grade(other.admin)).status).toBe(404);
    const progress = async () =>
      (await school.teacher.api.get('/assignments')).body.data.find((a: { id: string }) => a.id === homework.id);
    expect(await progress()).toMatchObject({ toCheck: 1, classSize: 1 });
    expect((await grade(school.teacher)).status).toBeLessThan(300);
    expect(await progress()).toMatchObject({ toCheck: 0, _count: { submissions: 1 } });
    expect((await hand(school.asha, homework.id)).status).toBe(409);
  });
});

describe('families', () => {
  it("see only their own child's record, attendance and bills", async () => {
    await Promise.all([createInvoice(school, school.asha.id), createInvoice(school, school.ravi.id)]);
    for (const person of [school.asha, school.ashaParent]) {
      for (const path of ['/students/', '/attendance/student/']) {
        expect((await person.api.get(path + school.asha.id)).status).toBe(200);
        expect((await person.api.get(path + school.ravi.id)).status).toBe(404);
      }
      const bills = (await person.api.get('/finance/invoices')).body.data as { studentId?: string; student?: { id: string } }[];
      expect(new Set(bills.map((b) => b.studentId ?? b.student?.id))).toEqual(new Set([school.asha.id]));
    }
    expect((await school.ashaParent.api.get(`/parent/children/${school.ravi.id}/fees`)).status).toBe(403);
  });
});

describe('notifications', () => {
  const note = { title: 'Hello', message: 'A short note' };
  const inbox = async (person: { api: TestSchool['admin']['api'] }) =>
    (await person.api.get('/notifications')).body.data.notifications.map((n: { title: string }) => n.title);

  it('start empty, and reach only the chosen group in the same school', async () => {
    const [mine, theirs] = await Promise.all([createSchool(), createSchool()]);
    expect(await inbox(mine.asha)).toEqual([]);
    const sent = await mine.admin.api.post('/notifications').send({ ...note, targetAudience: 'STUDENTS' });
    expect(sent.body.data.count).toBe(2);
    expect(await inbox(mine.asha)).toEqual(['Hello']);
    expect(await inbox(mine.ashaParent)).toEqual([]);
    expect(await inbox(theirs.asha)).toEqual([]);
  });

  it('are sent by staff only, and by teachers only to families they teach', async () => {
    const send = (person: { api: TestSchool['admin']['api'] }, to: object) => person.api.post('/notifications').send({ ...note, ...to });
    expect((await send(school.asha, { targetUserId: school.ravi.userId })).status).toBe(403);
    expect((await send(school.ashaParent, { targetAudience: 'ALL' })).status).toBe(403);
    expect((await send(school.teacher, { targetAudience: 'ALL' })).status).toBe(403);
    expect((await send(school.teacher, { targetUserId: school.raviParent.userId })).status).toBe(403);
    expect((await send(school.teacher, { targetUserId: school.ashaParent.userId })).status).toBe(201);
    expect((await send(school.admin, {})).status).toBe(400);
  });

  it('link only to pages in the app', async () => {
    for (const link of ['https://example.com', '//example.com', '/\\example.com', 'javascript:alert(1)']) {
      const res = await school.admin.api.post('/notifications').send({ ...note, link, targetAudience: 'ALL' });
      expect([link, res.status]).toEqual([link, 400]);
    }
  });

  it("can't be read or deleted by someone else", async () => {
    const { id } = await prisma.notification.create({ data: { userId: school.asha.userId, ...note } });
    await school.ravi.api.delete(`/notifications/${id}`);
    await school.ravi.api.patch(`/notifications/${id}/read`);
    expect(await prisma.notification.findUnique({ where: { id } })).toMatchObject({ isRead: false });
  });
});
