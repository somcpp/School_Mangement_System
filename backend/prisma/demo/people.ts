/**
 * @file people.ts
 * @description Builds one demo school's staff, classes, students, parents and timetable as rows.
 */
import { randomUUID } from 'crypto';
import { DayOfWeek, Gender, Prisma, UserRole } from '@prisma/client';
import { AREAS, BOYS, FATHERS, GIRLS, MOTHERS, SUBJECTS, SURNAMES, type DemoSchool } from './config.js';
import type { Random } from './dates.js';

export const PERIODS = [
  ['08:30', '09:15'],
  ['09:15', '10:00'],
  ['10:15', '11:00'],
  ['11:00', '11:45'],
  ['12:30', '13:15'],
  ['13:15', '14:00'],
] as const;

const DAYS = [
  DayOfWeek.MONDAY,
  DayOfWeek.TUESDAY,
  DayOfWeek.WEDNESDAY,
  DayOfWeek.THURSDAY,
  DayOfWeek.FRIDAY,
  DayOfWeek.SATURDAY,
];

export interface DemoStudent {
  id: string;
  userId: string;
  classId: string;
  sectionId: string;
  /** 0 to 1. Drives both marks and how good the homework is. */
  ability: number;
  /** Chance of being in school on a given day. */
  presence: number;
}

export interface SectionRef {
  id: string;
  classId: string;
  level: number;
  name: string;
}

export type PasswordHashes = Record<'admin' | 'teacher' | 'student' | 'parent', string>;

interface Context {
  schoolId: string;
  yearId: string;
  yearStart: number;
  hashes: PasswordHashes;
  random: Random;
}

export const buildPeople = (school: DemoSchool, ctx: Context) => {
  const { schoolId, yearId, yearStart, hashes, random } = ctx;
  const users: Prisma.UserCreateManyInput[] = [];
  const addUser = (name: string, email: string, role: UserRole, passwordHash: string, phone?: string) => {
    const id = randomUUID();
    users.push({ id, schoolId, name, email, role, passwordHash, phone });
    return id;
  };
  const phone = () => `+91 9${random.int(1000, 9999)} ${random.int(10000, 99999)}`;

  const adminId = addUser(school.admin.name, school.admin.email, UserRole.SCHOOL_ADMIN, hashes.admin, school.phone);

  const subjects = SUBJECTS.map((s) => ({ id: randomUUID(), schoolId, name: s.name, code: s.code, type: 'CORE' }));
  const classes = school.classes.map((level) => ({ id: randomUUID(), schoolId, name: `Class ${level}`, numericOrder: level }));
  const sections: SectionRef[] = classes.flatMap((c) =>
    school.sections.map((name) => ({ id: randomUUID(), classId: c.id, level: c.numericOrder, name })),
  );
  const roomOf = (section: SectionRef) => `Room ${section.level}0${school.sections.indexOf(section.name) + 1}`;

  const teachers: (Prisma.TeacherCreateManyInput & { id: string })[] = [];
  const classSubjects: Prisma.ClassSubjectCreateManyInput[] = [];
  const teacherFor = new Map<string, { id: string; userId: string }>();
  school.teachers.forEach((t, i) => {
    const userId = addUser(t.name, t.email, UserRole.TEACHER, hashes.teacher, phone());
    const id = randomUUID();
    teachers.push({
      id,
      schoolId,
      userId,
      employeeId: `TCH-${String(i + 1).padStart(3, '0')}`,
      designation: t.designation,
      qualification: t.qualification,
      gender: t.gender,
      phone: phone(),
      joiningDate: new Date(Date.UTC(yearStart - random.int(1, 12), 3, 1)),
    });
    const subjectId = subjects.find((s) => s.code === t.subject)!.id;
    for (const level of t.classes) {
      const classId = classes.find((c) => c.numericOrder === level)!.id;
      classSubjects.push({ schoolId, classId, subjectId, teacherId: id });
      teacherFor.set(`${classId}:${subjectId}`, { id, userId });
    }
  });

  // Each section starts the day on a different subject, so no teacher is in two rooms at once.
  const timetable: Prisma.TimetableCreateManyInput[] = sections.flatMap((section, s) =>
    DAYS.flatMap((dayOfWeek, d) =>
      PERIODS.map(([startTime, endTime], p) => {
        const index = (s + d + p) % subjects.length;
        const subject = subjects[index];
        return {
          schoolId,
          academicYearId: yearId,
          classId: section.classId,
          sectionId: section.id,
          subjectId: subject.id,
          teacherId: teacherFor.get(`${section.classId}:${subject.id}`)!.id,
          dayOfWeek,
          periodNumber: p + 1,
          startTime,
          endTime,
          roomNumber: SUBJECTS[index].room ?? roomOf(section),
        };
      }),
    ),
  );

  const parents: (Prisma.ParentCreateManyInput & { id: string })[] = [];
  const students: Prisma.StudentCreateManyInput[] = [];
  const enrollments: Prisma.EnrollmentCreateManyInput[] = [];
  const roster: DemoStudent[] = [];
  const families: { parentId: string; surname: string; address: string; phone: string; level: number }[] = [];
  const emails = new Set<string>();
  let count = 0;

  const addFamily = (surname: string, level: number, fixed?: { name: string; email: string }) => {
    const father = random.chance(0.55);
    const number = phone();
    const address = `${random.int(1, 240)}, ${random.pick(AREAS)}`;
    const id = randomUUID();
    const name = fixed?.name ?? `${random.pick(father ? FATHERS : MOTHERS)} ${surname}`;
    const email = fixed?.email ?? `family${families.length + 1}@${school.domain}`;
    parents.push({
      id,
      schoolId,
      userId: addUser(name, email, UserRole.PARENT, hashes.parent, number),
      relationship: fixed || father ? 'FATHER' : 'MOTHER',
      phone: number,
      address,
    });
    const family = { parentId: id, surname, address, phone: number, level };
    families.push(family);
    return family;
  };

  // Created first, so the demo parent has two children: one in the youngest class, one in Class 10.
  const starFamily = school.star
    ? addFamily(school.star.last, school.star.className, {
        name: school.star.parentName,
        email: school.star.parentEmail,
      })
    : undefined;

  for (const section of sections) {
    const names = new Set<string>();
    const pupils = Array.from({ length: school.studentsPerSection }, (_, i) => {
      const star = school.star;
      if (star && i === 0 && star.className === section.level && star.section === section.name) {
        return { first: star.first, gender: Gender.MALE, family: starFamily!, email: star.email, star: true };
      }
      const boy = random.chance(0.52);
      // About one child in eight has an older or younger sibling in the school.
      const older = families.filter((f) => f.level < section.level);
      const isStarSibling = starFamily && i === 0 && section === sections[0];
      const family = isStarSibling
        ? starFamily
        : older.length > 0 && random.chance(0.12)
          ? random.pick(older)
          : addFamily(random.pick(SURNAMES), section.level);
      let first = random.pick(boy ? BOYS : GIRLS);
      while (names.has(`${first} ${family.surname}`)) first = random.pick(boy ? BOYS : GIRLS);
      names.add(`${first} ${family.surname}`);
      return { first, gender: boy ? Gender.MALE : Gender.FEMALE, family, email: '', star: false };
    });
    pupils.sort((a, b) => a.first.localeCompare(b.first) || a.family.surname.localeCompare(b.family.surname));

    pupils.forEach((pupil, i) => {
      count += 1;
      const last = pupil.family.surname;
      const base = `${pupil.first}.${last}`.toLowerCase();
      let email = pupil.email || `${base}@${school.domain}`;
      for (let n = 2; emails.has(email) || (!pupil.star && email === school.star?.email); n += 1) {
        email = `${base}${n}@${school.domain}`;
      }
      emails.add(email);
      const id = randomUUID();
      const userId = addUser(`${pupil.first} ${last}`, email, UserRole.STUDENT, hashes.student);
      students.push({
        id,
        schoolId,
        userId,
        parentId: pupil.family.parentId,
        admissionNo: `ADM-${yearStart}-${String(count).padStart(3, '0')}`,
        firstName: pupil.first,
        lastName: last,
        dateOfBirth: new Date(Date.UTC(yearStart - section.level - 5, random.int(0, 11), random.int(1, 28))),
        gender: pupil.gender,
        bloodGroup: random.pick(['A+', 'B+', 'O+', 'AB+', 'O-', 'B-']),
        emergencyContact: pupil.family.phone,
        address: pupil.family.address,
      });
      enrollments.push({
        schoolId,
        studentId: id,
        academicYearId: yearId,
        classId: section.classId,
        sectionId: section.id,
        rollNumber: String(i + 1),
      });
      roster.push({
        id,
        userId,
        classId: section.classId,
        sectionId: section.id,
        ability: pupil.star ? 0.84 : 0.38 + random.next() * 0.58,
        // Roughly one in fourteen is below the 75% needed for board exams.
        presence: pupil.star ? 0.94 : random.chance(0.07) ? 0.58 + random.next() * 0.14 : 0.9 + random.next() * 0.09,
      });
    });
  }

  return {
    adminId,
    starUserId: users.find((u) => u.email === school.star?.email)?.id,
    users,
    subjects,
    classes,
    sections,
    sectionRows: sections.map((s) => ({ id: s.id, schoolId, classId: s.classId, name: s.name, roomNumber: roomOf(s) })),
    teachers,
    classSubjects,
    timetable,
    parents,
    students,
    enrollments,
    roster,
    teacherFor,
  };
};

export type People = ReturnType<typeof buildPeople>;
