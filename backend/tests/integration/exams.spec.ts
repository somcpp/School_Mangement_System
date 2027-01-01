import { beforeEach, describe, expect, it } from 'vitest';
import { prisma } from '../../src/db/prisma.js';
import { as, createInvoice, createPerson, createSchool, type TestSchool } from './fixtures.js';

let school: TestSchool;
let examId: string;
let papers: { six: string; seven: string };

/** A finished exam with a paper in each class. Asha has 32 of 40, Ravi has nothing yet. */
beforeEach(async () => {
  school = await createSchool();
  const paper = (place: TestSchool['six']) => ({
    classId: place.id, subjectId: place.subjectId, examDate: new Date('2026-09-02'), startTime: '09:00', endTime: '10:00', maxMarks: 40, passMarks: 14,
  });
  const exam = await prisma.exam.create({
    data: {
      schoolId: school.schoolId, academicYearId: school.yearId, name: 'Half-yearly',
      startDate: new Date('2026-09-01'), endDate: new Date('2026-09-10'),
      subjects: { create: [paper(school.six), paper(school.seven)] },
    },
    include: { subjects: true },
  });
  examId = exam.id;
  const of = (classId: string) => exam.subjects.find((p) => p.classId === classId)!.id;
  papers = { six: of(school.six.id), seven: of(school.seven.id) };
  await prisma.examResult.create({
    data: { examSubjectId: papers.six, studentId: school.asha.id, marksObtained: 32, grade: 'A', remarks: 'Neat work' },
  });
});
const publish = (published = true, who = school.admin) => who.api.patch(`/exams/${examId}/published`).send({ published });

describe('families and results', () => {
  it('see nothing until the school publishes, and nothing again if it is taken back', async () => {
    const card = `/exams/${examId}/report-card/${school.asha.id}`;
    const all = `/exams/students/${school.asha.id}/results`;
    const seen = async (who: TestSchool['asha']) => ({
      card: (await who.api.get(card)).status,
      results: (await who.api.get(all)).body.data.reportCards.length,
      profile: (await who.api.get(`/students/${school.asha.id}`)).body.data?.recentResults?.length ?? 0,
    });
    for (const who of [school.asha, school.ashaParent]) {
      expect(await seen(who)).toEqual({ card: 404, results: 0, profile: 0 });
    }
    expect((await school.asha.api.get(all)).body.data.waiting).toEqual([{ id: examId, name: 'Half-yearly' }]);
    expect((await school.admin.api.get(card)).status).toBe(200);

    expect((await publish()).status).toBe(200);
    expect(await seen(school.ashaParent)).toMatchObject({ card: 200, results: 1 });
    await publish(false);
    expect(await seen(school.ashaParent)).toMatchObject({ card: 404, results: 0 });
  });

  it("never see another family's results", async () => {
    await publish();
    for (const who of [school.ravi, school.raviParent]) {
      expect((await who.api.get(`/exams/${examId}/report-card/${school.asha.id}`)).status).toBe(404);
      expect((await who.api.get(`/exams/students/${school.asha.id}/results`)).status).toBe(404);
    }
  });

  it('get a correct card, with the class average only when it hides who scored what', async () => {
    await publish();
    const card = async () => (await school.asha.api.get(`/exams/${examId}/report-card/${school.asha.id}`)).body.data;
    expect(await card()).toMatchObject({
      school: { name: 'Test School' },
      subjects: [{ marksObtained: 32, percentage: 80, grade: 'A', classAverage: null }],
      summary: { percentage: 80, overallGrade: 'A', resultStatus: 'PASS' },
    });
    for (const [i, marks] of [20, 8].entries()) {
      const student = await prisma.student.create({
        data: { schoolId: school.schoolId, admissionNo: `N${i}`, firstName: 'New', lastName: `${i}`, dateOfBirth: new Date('2014-01-01') },
      });
      await prisma.examResult.create({ data: { examSubjectId: papers.six, studentId: student.id, marksObtained: marks } });
    }
    expect((await card()).subjects[0].classAverage).toBe(50); // 32, 20 and 8 of 40
  });
});

describe('publishing', () => {
  it('is only for the admin, and needs marks and a finished exam', async () => {
    for (const who of [school.teacher, school.asha, school.ashaParent]) expect((await publish(true, who as never)).status).toBe(403);
    const other = await createSchool();
    expect((await publish(true, other.admin)).status).toBe(404);

    await prisma.exam.update({ where: { id: examId }, data: { endDate: new Date('2099-01-01') } });
    expect((await publish()).status).toBe(400);
    await prisma.exam.update({ where: { id: examId }, data: { endDate: new Date('2026-09-10') } });
    await prisma.examResult.deleteMany({ where: { examSubjectId: papers.six } });
    expect((await publish()).status).toBe(400);
  });

  it('stops teachers changing marks, while the office still can', async () => {
    const send = (who: typeof school.admin, marksObtained: number) =>
      who.api.post('/exams/marks').send({ examSubjectId: papers.six, marks: [{ studentId: school.asha.id, marksObtained }] });
    expect((await send(school.teacher, 41)).status).toBe(400); // over the maximum
    expect((await send(school.teacher, 36)).status).toBe(200);
    // The remark stays when only the mark is corrected.
    expect(await prisma.examResult.findFirst({ where: { examSubjectId: papers.six } })).toMatchObject({ grade: 'A+', remarks: 'Neat work' });
    await publish();
    expect((await send(school.teacher, 30)).status).toBe(409);
    expect((await send(school.admin, 30)).status).toBe(200);
  });
});

describe('staff views of an exam', () => {
  it('admins see every class, teachers the classes they take, families neither', async () => {
    const summary = (who: typeof school.admin) => who.api.get(`/exams/${examId}/results`);
    const admin = (await summary(school.admin)).body.data;
    expect(admin.classes).toMatchObject([
      { name: 'Class 6', students: 1, withMarks: 1, average: 80, grades: { A: 1 } },
      { name: 'Class 7', students: 1, withMarks: 0, average: null, grades: {} },
    ]);
    const teacher = (await summary(school.teacher)).body.data;
    expect(teacher.papers).toMatchObject([{ id: papers.six, marksIn: 1, students: 1, average: 80, canEnter: true }]);
    expect((await summary(school.ashaParent)).status).toBe(403);
    expect((await summary((await createSchool()).admin)).status).toBe(404);
  });

  it('mark sheets and class lists open only for the teacher of the class', async () => {
    const sheet = await school.teacher.api.get(`/exams/papers/${papers.six}/marks`);
    expect(sheet.body.data.students).toMatchObject([{ id: school.asha.id, marksObtained: 32 }]);
    expect((await school.teacher.api.get(`/exams/papers/${papers.seven}/marks`)).status).toBe(403);
    expect((await school.asha.api.get(`/exams/papers/${papers.six}/marks`)).status).toBe(403);
    expect((await school.teacher.api.get(`/exams/${examId}/results/${school.six.id}`)).body.data).toMatchObject([{ percentage: 80, grade: 'A', belowPass: 0 }]);
    expect((await school.teacher.api.get(`/exams/${examId}/results/${school.seven.id}`)).status).toBe(403);
  });
});

describe('reports', () => {
  const range = 'startDate=2026-09-01&endDate=2026-09-30';
  it('attendance counts late as in school and half a day as half, and never invents 100%', async () => {
    const day = (date: string, status: 'LATE' | 'HALF_DAY' | 'EXCUSED') =>
      prisma.attendance.create({
        data: {
          schoolId: school.schoolId, academicYearId: school.yearId, classId: school.six.id, sectionId: school.six.sectionId,
          date: new Date(date), records: { create: { studentId: school.asha.id, status } },
        },
      });
    await day('2026-09-01', 'LATE');
    await day('2026-09-02', 'HALF_DAY');
    await day('2026-09-03', 'EXCUSED');
    const six = (await school.admin.api.get(`/reports/attendance?classId=${school.six.id}&${range}`)).body.data;
    expect(six).toMatchObject({ overallAttendanceRate: 75, students: [{ totalDays: 2, percentage: 75 }] });
    expect(six.days).toEqual([{ date: '2026-09-01', rate: 100, absent: 0 }, { date: '2026-09-02', rate: 50, absent: 0 }]);
    const seven = (await school.admin.api.get(`/reports/attendance?classId=${school.seven.id}&${range}`)).body.data;
    expect(seven).toMatchObject({ overallAttendanceRate: null, students: [{ percentage: null }] });
  });

  it('fees include bills without a structure and leave out cancelled ones', async () => {
    const bill = await createInvoice(school, school.asha.id, 1000);
    await prisma.feeInvoice.update({ where: { id: bill.id }, data: { paidAmount: 250.5, balanceAmount: 749.5, dueDate: new Date('2026-05-01') } });
    const cancelled = await createInvoice(school, school.ravi.id, 9000);
    await prisma.feeInvoice.update({ where: { id: cancelled.id }, data: { status: 'VOID' } });
    expect((await school.admin.api.get('/reports/fees')).body.data.totals).toMatchObject({
      invoicesCount: 1, totalBilled: 1000, totalCollected: 250.5, totalPending: 749.5, overdue: 749.5, overdueInvoices: 1, notYetDue: 0,
    });
  });

  it('are closed to everyone but admins, and to classes of another school', async () => {
    const other = await createSchool();
    expect((await school.admin.api.get(`/reports/attendance?classId=${other.six.id}&${range}`)).status).toBe(400);
    for (const who of [school.teacher, school.asha, school.ashaParent]) expect((await who.api.get('/reports/fees')).status).toBe(403);
    const platform = await createPerson('SUPER_ADMIN', null, 'platform');
    expect((await as(platform.token).get(`/reports/fees?schoolId=${school.schoolId}`)).status).toBe(200);
  });
});
