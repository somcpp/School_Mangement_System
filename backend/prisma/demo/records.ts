/**
 * @file records.ts
 * @description Builds what happened during the year: attendance, exams, homework, fees, notices.
 */
import { randomUUID } from 'crypto';
import { AttendanceStatus, AudienceType, ExamStatus, InvoiceStatus, PaymentMethod, Prisma } from '@prisma/client';
import type { DemoSchool } from './config.js';
import { addDays, at, isSchoolDay, schoolDaysBefore, type Random, type schoolYear } from './dates.js';
import type { People } from './people.js';

interface Context {
  schoolId: string;
  yearId: string;
  year: ReturnType<typeof schoolYear>;
  today: Date;
  random: Random;
}

export const buildAttendance = (people: People, { schoolId, yearId, year, today, random }: Context) => {
  const registers: Prisma.AttendanceCreateManyInput[] = [];
  const records: Prisma.AttendanceRecordCreateManyInput[] = [];
  const mathsId = people.subjects[0].id;
  const days = schoolDaysBefore(today, 60, year.on(4, 1));
  if (isSchoolDay(today)) days.push(today);

  for (const date of days) {
    people.sections.forEach((section, i) => {
      // Some of today's registers are still to be taken, so there is something to do.
      if (date === today && i % 5 > 2) return;
      const id = randomUUID();
      const takenById = people.teacherFor.get(`${section.classId}:${mathsId}`)!.userId;
      registers.push({
        id, schoolId, academicYearId: yearId, classId: section.classId, sectionId: section.id, date, takenById,
        createdAt: at(date, '08:40'),
      });
      for (const student of people.roster.filter((s) => s.sectionId === section.id)) {
        const present = random.chance(student.presence);
        const roll = random.next();
        records.push({
          attendanceId: id,
          studentId: student.id,
          status: present
            ? roll < 0.03 ? AttendanceStatus.LATE : AttendanceStatus.PRESENT
            : roll < 0.15 ? AttendanceStatus.EXCUSED : AttendanceStatus.ABSENT,
          reason: present ? null : roll < 0.15 ? 'Family function' : roll < 0.45 ? 'Unwell' : null,
        });
      }
    });
  }
  return { registers, records };
};

/** Some subjects go better than others, and not the same way in every class. */
const EASE: Record<string, number> = { MATH101: -0.09, SCI101: 0.01, ENG101: 0.06, SST101: -0.03, HIN101: 0.08, CS101: 0.12 };

/** Same scale as ExamsService.calculateGrade. */
const gradeFor = (percent: number) =>
  percent >= 90 ? 'A+' : percent >= 80 ? 'A' : percent >= 70 ? 'B+' : percent >= 60 ? 'B' : percent >= 50 ? 'C' : percent >= 40 ? 'D' : 'F';

export const buildExams = (people: People, { schoolId, yearId, year, today, random }: Context) => {
  const plan = [
    { name: 'Periodic Test 1', term: 'Term 1', start: year.on(7, 13), max: 40 },
    { name: 'Half-Yearly Examination', term: 'Term 1', start: year.on(9, 21), max: 80 },
    { name: 'Periodic Test 2', term: 'Term 2', start: year.on(12, 7), max: 40 },
    { name: 'Periodic Test 3', term: 'Term 2', start: year.on(1, 18), max: 40 },
    { name: 'Annual Examination', term: 'Term 2', start: year.on(2, 22), max: 80 },
  ];
  const exams: Prisma.ExamCreateManyInput[] = [];
  const papers: Prisma.ExamSubjectCreateManyInput[] = [];
  const results: Prisma.ExamResultCreateManyInput[] = [];

  for (const item of plan) {
    const examId = randomUUID();
    const dates: Date[] = [];
    for (let d = item.start; dates.length < people.subjects.length; d = addDays(d, 1)) if (isSchoolDay(d)) dates.push(d);
    const end = dates[dates.length - 1];
    const done = end < today;
    // An exam stays open for marking for a while, so there is something to do.
    const published = done && addDays(end, 45) < today;
    exams.push({
      id: examId, schoolId, academicYearId: yearId, name: item.name, term: item.term, startDate: item.start, endDate: end,
      status: published ? ExamStatus.PUBLISHED : done ? ExamStatus.COMPLETED : item.start <= today ? ExamStatus.ONGOING : ExamStatus.UPCOMING,
    });
    people.classes.forEach((cls, c) =>
      people.subjects.forEach((subject, s) => {
        const id = randomUUID();
        papers.push({
          id, examId, classId: cls.id, subjectId: subject.id, examDate: dates[(s + c) % dates.length],
          startTime: '09:00', endTime: item.max === 80 ? '12:00' : '10:30',
          maxMarks: item.max, passMarks: Math.ceil(item.max * 0.33), roomNumber: `Hall ${c + 1}`,
        });
        // While marking is open, a third of the papers have no marks yet, Class 10 Maths included.
        const waiting = !published && (s + people.classes.length - c - 1) % 3 === 0;
        if (!done || waiting) return;
        for (const student of people.roster.filter((r) => r.classId === cls.id)) {
          const share = Math.min(0.99, Math.max(0.16, student.ability + EASE[subject.code] * (1 + ((c + s) % 3) / 2) + (random.next() - 0.5) * 0.24));
          results.push({
            examSubjectId: id, studentId: student.id, marksObtained: Math.round(share * item.max),
            grade: gradeFor((Math.round(share * item.max) / item.max) * 100),
          });
        }
      }),
    );
  }
  return { exams, papers, results };
};

const HOMEWORK: Record<string, [string, string][]> = {
  MATH101: [
    ['Exercise 4.3, questions 1 to 8', 'Show every step. Check each answer by putting it back into the question.'],
    ['Word problems worksheet', 'Solve all ten. Write the equation before you start calculating.'],
  ],
  SCI101: [['Lab report: this week\'s experiment', 'Aim, method, readings, graph and your conclusion.']],
  ENG101: [['Letter to the editor', 'A formal letter of 150 to 200 words about plastic waste in your area.']],
  SST101: [['Map work', 'Mark the major soil types and two river projects on the outline map of India.']],
  HIN101: [['निबंध: मेरा प्रिय त्योहार', 'लगभग 200 शब्दों में निबंध लिखिए।']],
  CS101: [['Loops worksheet', 'Complete the ten loop exercises. Paste your code and its output.']],
};

export const buildHomework = (people: People, { schoolId, yearId, today, random }: Context) => {
  const assignments: Prisma.AssignmentCreateManyInput[] = [];
  const submissions: Prisma.AssignmentSubmissionCreateManyInput[] = [];
  const dueOffsets = [3, -4, 1, -9, 6, 2, -2];
  people.sections.forEach((section) => {
    let n = 0;
    for (const subject of people.subjects) {
      for (const [title, description] of HOMEWORK[subject.code]) {
        const offset = dueOffsets[n++];
        const due = at(addDays(today, offset), '23:59');
        const id = randomUUID();
        assignments.push({
          id, schoolId, academicYearId: yearId, classId: section.classId, sectionId: section.id, subjectId: subject.id,
          teacherId: people.teacherFor.get(`${section.classId}:${subject.id}`)!.id,
          title, description, dueDate: due, maxMarks: 20, createdAt: at(addDays(today, offset - 7), '14:00'),
        });
        const graded = offset < -5;
        for (const student of people.roster.filter((r) => r.sectionId === section.id)) {
          if (!random.chance(offset < 0 ? 0.88 : offset <= 2 ? 0.35 : 0)) continue;
          submissions.push({
            assignmentId: id, studentId: student.id, content: 'Completed in my notebook and checked.',
            submittedAt: at(addDays(today, Math.min(offset, 0) - 1), '18:30'),
            status: graded ? 'GRADED' : 'SUBMITTED',
            marksObtained: graded ? Math.min(20, Math.max(6, Math.round(20 * (student.ability + random.next() * 0.1)))) : null,
            feedback: graded ? (student.ability > 0.75 ? 'Clear and complete.' : 'Good effort. Show more working.') : null,
            gradedAt: graded ? at(addDays(today, offset + 2), '16:00') : null,
          });
        }
      }
    }
  });
  return { assignments, submissions };
};

export const buildFees = (school: DemoSchool, people: People, { schoolId, yearId, year, today, random }: Context) => {
  const structures: Prisma.FeeStructureCreateManyInput[] = [];
  const items: Prisma.FeeItemCreateManyInput[] = [];
  const invoices: Prisma.FeeInvoiceCreateManyInput[] = [];
  const payments: Prisma.FeePaymentCreateManyInput[] = [];
  const quarters = [
    { name: 'Quarter 1', due: year.on(4, 15) },
    { name: 'Quarter 2', due: year.on(7, 15) },
    { name: 'Quarter 3', due: year.on(10, 15) },
    { name: 'Quarter 4', due: year.on(1, 15) },
  ];
  const number = (kind: string, n: number) => `${kind}-${year.start}-${String(n).padStart(5, '0')}`;

  for (const cls of people.classes) {
    const tuition = school.termFee + (cls.numericOrder - 6) * 500;
    const total = tuition + 1500 + 800;
    quarters.forEach((quarter, q) => {
      const feeStructureId = randomUUID();
      structures.push({
        id: feeStructureId, schoolId, academicYearId: yearId, classId: cls.id, name: `${quarter.name} fee`,
        totalAmount: total, dueDate: quarter.due, frequency: 'QUARTERLY',
      });
      items.push(
        { feeStructureId, name: 'Tuition', amount: tuition },
        { feeStructureId, name: 'Labs and computers', amount: 1500 },
        { feeStructureId, name: 'Sports and activities', amount: 800 },
      );
      // Bills go out a month before they are due.
      const issued = addDays(quarter.due, -30);
      if (q > 0 && issued > today) return;
      const overdue = quarter.due < today;
      for (const student of people.roster.filter((r) => r.classId === cls.id)) {
        const isStar = student.userId === people.starUserId;
        const roll = isStar ? (overdue ? 0 : 1) : random.next();
        const late = q === quarters.length - 1 || addDays(quarter.due, 120) > today;
        const fullShare = overdue ? (late ? 0.82 : 0.97) : 0.4;
        const paid = roll < fullShare ? total : roll < fullShare + 0.08 && overdue ? 8000 : 0;
        const id = randomUUID();
        invoices.push({
          id, schoolId, academicYearId: yearId, studentId: student.id, feeStructureId,
          invoiceNumber: number('INV', invoices.length + 1), totalAmount: total, paidAmount: paid, balanceAmount: total - paid,
          dueDate: quarter.due, createdAt: at(issued, '10:00'),
          status: paid === total ? InvoiceStatus.PAID : overdue ? InvoiceStatus.OVERDUE : paid > 0 ? InvoiceStatus.PARTIAL : InvoiceStatus.PENDING,
        });
        if (!paid) continue;
        const method = random.pick([PaymentMethod.UPI, PaymentMethod.UPI, PaymentMethod.UPI, PaymentMethod.CASH, PaymentMethod.CHEQUE, PaymentMethod.BANK_TRANSFER]);
        const wanted = addDays(quarter.due, random.int(-25, 8));
        const paidOn = wanted < today ? wanted : addDays(today, -1);
        payments.push({
          schoolId, feeInvoiceId: id, studentId: student.id, receiptNumber: number('REC', payments.length + 1), amount: paid,
          paymentMethod: method, paidAt: at(paidOn, '11:15'),
          transactionRef: method === PaymentMethod.CASH ? null : String(random.int(100000000, 999999999)),
        });
      }
    });
  }
  // The app continues counting from here
  const counters: Prisma.NumberSequenceCreateManyInput[] = [
    { schoolId, kind: 'INV', year: year.start, last: invoices.length },
    { schoolId, kind: 'REC', year: year.start, last: payments.length },
  ];
  return { structures, items, invoices, payments, counters };
};

export const buildNotices = (people: People, { schoolId, today }: Context): Prisma.AnnouncementCreateManyInput[] =>
  (
    [
      [-1, 'Annual sports day practice', 'Practice starts at 7:45 am on the main ground. Students taking part should bring sports shoes and a water bottle.', AudienceType.ALL, 'NORMAL'],
      [-3, 'Parent-teacher meeting this Saturday', 'Meet your child\'s teachers between 9 am and 12 noon. Please bring the report card.', AudienceType.PARENTS, 'HIGH'],
      [-5, 'Periodic Test 2 marks', 'Please finish entering marks for your classes by Friday.', AudienceType.TEACHERS, 'HIGH'],
      [-8, 'Library books to return', 'Return books borrowed last term so they can be counted.', AudienceType.STUDENTS, 'LOW'],
      [-14, 'Winter uniform', 'Students should wear the full winter uniform from Monday.', AudienceType.ALL, 'NORMAL'],
    ] as const
  ).map(([days, title, content, targetAudience, priority]) => ({
    schoolId, authorId: people.adminId, title, content, targetAudience, priority, createdAt: at(addDays(today, days), '09:30'),
  }));
