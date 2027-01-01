/**
 * @file seed.ts
 * @description Creates the platform admin and two demo schools.
 *
 *   npm run db:seed    adds whatever is missing
 *   npm run db:reset   deletes the two demo schools and creates them again, dated from today
 *
 * The demo passwords are public, so it refuses to run against an online database.
 */
import { SchoolStatus, SubscriptionPlan, UserRole } from '@prisma/client';
import bcrypt from 'bcryptjs';
import { env } from '../src/config/env.js';
import { prisma } from '../src/db/prisma.js';
import { PASSWORDS, SCHOOLS, type DemoSchool } from './demo/config.js';
import { addDays, createRandom, schoolYear, todayInIndia } from './demo/dates.js';
import { addNotes } from './demo/notes.js';
import { buildPeople, type PasswordHashes } from './demo/people.js';
import { buildAttendance, buildExams, buildFees, buildHomework, buildNotices } from './demo/records.js';

const assertLocalDatabase = () => {
  const host = new URL(env.DATABASE_URL).hostname;
  if (!['localhost', '127.0.0.1', 'postgres'].includes(host) && process.env.ALLOW_DEMO_SEED !== 'true') {
    throw new Error(`Refusing to add demo data to "${host}". Use a local database.`);
  }
};

const createSchool = async (school: DemoSchool, hashes: PasswordHashes, seed: number) => {
  const today = todayInIndia();
  const year = schoolYear(today);
  const random = createRandom(seed);

  await prisma.$transaction(
    async (tx) => {
      const { id: schoolId } = await tx.school.create({
        data: {
          name: school.name,
          code: school.code,
          email: `info@${school.domain}`,
          phone: school.phone,
          address: school.address,
          status: SchoolStatus.ACTIVE,
          subscriptions: {
            create: {
              plan: SubscriptionPlan.PRO,
              status: 'ACTIVE',
              amount: 99,
              billingCycle: 'ANNUALLY',
              startDate: year.on(4, 1),
              endDate: addDays(today, 365),
              nextBillingDate: addDays(today, 365),
            },
          },
        },
      });
      const { id: yearId } = await tx.academicYear.create({
        data: { schoolId, name: year.name, startDate: year.on(4, 1), endDate: year.on(3, 31), isCurrent: true },
      });

      const people = buildPeople(school, { schoolId, yearId, yearStart: year.start, hashes, random });
      await tx.user.createMany({ data: people.users });
      await tx.subject.createMany({ data: people.subjects });
      await tx.class.createMany({ data: people.classes });
      await tx.section.createMany({ data: people.sectionRows });
      await tx.teacher.createMany({ data: people.teachers });
      await tx.classSubject.createMany({ data: people.classSubjects });
      await tx.timetable.createMany({ data: people.timetable });
      await tx.parent.createMany({ data: people.parents });
      await tx.student.createMany({ data: people.students });
      await tx.enrollment.createMany({ data: people.enrollments });

      const ctx = { schoolId, yearId, year, today, random };
      const attendance = buildAttendance(people, ctx);
      await tx.attendance.createMany({ data: attendance.registers });
      await tx.attendanceRecord.createMany({ data: attendance.records });

      const exams = buildExams(people, ctx);
      await tx.exam.createMany({ data: exams.exams });
      await tx.examSubject.createMany({ data: exams.papers });
      await tx.examResult.createMany({ data: exams.results });

      const homework = buildHomework(people, ctx);
      await tx.assignment.createMany({ data: homework.assignments });
      await tx.assignmentSubmission.createMany({ data: homework.submissions });

      await addNotes(tx, schoolId, today);

      const fees = buildFees(school, people, ctx);
      await tx.feeStructure.createMany({ data: fees.structures });
      await tx.feeItem.createMany({ data: fees.items });
      await tx.feeInvoice.createMany({ data: fees.invoices });
      await tx.feePayment.createMany({ data: fees.payments });
      await tx.numberSequence.createMany({ data: fees.counters });

      await tx.announcement.createMany({ data: buildNotices(people, ctx) });
      console.log(
        `${school.name}: ${people.students.length} students, ${people.teachers.length} teachers, ${attendance.registers.length} registers`,
      );
    },
    { timeout: 60_000 },
  );
};

const main = async () => {
  assertLocalDatabase();
  const reset = process.argv.includes('--reset');
  if (reset) await prisma.school.deleteMany({ where: { code: { in: SCHOOLS.map((s) => s.code) } } });

  await prisma.user.upsert({
    where: { email: 'superadmin@platform.com' },
    update: {},
    create: {
      email: 'superadmin@platform.com',
      passwordHash: await bcrypt.hash(PASSWORDS.superAdmin, 12),
      name: 'Platform Admin',
      role: UserRole.SUPER_ADMIN,
    },
  });

  const [admin, teacher, student, parent] = await Promise.all(
    [PASSWORDS.admin, PASSWORDS.teacher, PASSWORDS.student, PASSWORDS.parent].map((p) => bcrypt.hash(p, 12)),
  );

  for (const [i, school] of SCHOOLS.entries()) {
    const existing = await prisma.school.findUnique({ where: { code: school.code }, select: { id: true } });
    if (existing) {
      const notes = await prisma.$transaction((tx) => addNotes(tx, existing.id, todayInIndia()));
      console.log(`${school.name}: already there, ${notes ? `added ${notes} notes` : 'left as it is'}`);
      continue;
    }
    await createSchool(school, { admin, teacher, student, parent }, 2026 + i);
  }
  console.log('Demo sign-ins are listed in README.md.');
};

main()
  .catch((error) => {
    console.error('Adding demo data failed:', error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
