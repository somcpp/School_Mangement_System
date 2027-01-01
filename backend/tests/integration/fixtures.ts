/**
 * A small school with every kind of person in it:
 *
 *   Class 6-A  maths, taught by `teacher`      student `asha`, parent `ashaParent`
 *   Class 7-A  science, taught by `otherTeacher`  student `ravi`, parent `raviParent`
 */
import { randomUUID } from 'crypto';
import { UserRole } from '@prisma/client';
import bcrypt from 'bcryptjs';
import request from 'supertest';
import { createApp } from '../../src/app.js';
import { prisma } from '../../src/db/prisma.js';
import { signAccessToken } from '../../src/utils/jwt.js';

export const app = createApp();
export const PASSWORD = 'Correct@Horse1';
const passwordHash = bcrypt.hashSync(PASSWORD, 4);
const API = '/api/v1';

/** Requests as one signed-in person, or as a visitor when no token is given. */
export const as = (token?: string) => {
  const send = (method: 'get' | 'post' | 'patch' | 'delete') => (path: string) => {
    const call = request(app)[method](API + path);
    return token ? call.set('Authorization', `Bearer ${token}`) : call;
  };
  return { get: send('get'), post: send('post'), patch: send('patch'), delete: send('delete') };
};

export const createPerson = async (role: UserRole, schoolId: string | null, name: string) => {
  const user = await prisma.user.create({
    data: { schoolId, role, name, email: `${name}.${randomUUID()}@example.test`.toLowerCase(), passwordHash },
  });
  const token = signAccessToken({ userId: user.id, email: user.email, role, schoolId });
  return { userId: user.id, email: user.email, token, api: as(token) };
};

export const createSchool = async () => {
  const { id: schoolId } = await prisma.school.create({
    data: { name: 'Test School', code: randomUUID().slice(0, 18), email: 'office@example.test', status: 'ACTIVE' },
  });
  const person = (role: UserRole, name: string) => createPerson(role, schoolId, name);

  const year = await prisma.academicYear.create({
    data: { schoolId, name: '2026-2027', startDate: new Date('2026-04-01'), endDate: new Date('2027-03-31'), isCurrent: true },
  });

  const createTeacher = async (name: string) => {
    const user = await person(UserRole.TEACHER, name);
    const { id } = await prisma.teacher.create({ data: { schoolId, userId: user.userId, employeeId: name } });
    return { ...user, id };
  };
  const createClass = async (name: string, subjectName: string, teacherId: string) => {
    const subject = await prisma.subject.create({ data: { schoolId, name: subjectName, code: subjectName } });
    const cls = await prisma.class.create({
      data: {
        schoolId,
        name,
        sections: { create: { schoolId, name: 'A' } },
        classSubjects: { create: { schoolId, subjectId: subject.id, teacherId } },
      },
      include: { sections: true },
    });
    return { id: cls.id, sectionId: cls.sections[0].id, subjectId: subject.id };
  };
  const createStudent = async (name: string, place: { id: string; sectionId: string }) => {
    const user = await person(UserRole.STUDENT, name);
    const parentUser = await person(UserRole.PARENT, `${name}-parent`);
    const parent = await prisma.parent.create({ data: { schoolId, userId: parentUser.userId, phone: '9000000000' } });
    const student = await prisma.student.create({
      data: {
        schoolId,
        userId: user.userId,
        parentId: parent.id,
        admissionNo: name,
        firstName: name,
        lastName: 'Test',
        dateOfBirth: new Date('2014-01-01'),
        enrollments: { create: { schoolId, academicYearId: year.id, classId: place.id, sectionId: place.sectionId } },
      },
    });
    return [{ ...user, id: student.id }, { ...parentUser, id: parent.id }] as const;
  };

  const admin = await person(UserRole.SCHOOL_ADMIN, 'admin');
  const teacher = await createTeacher('teacher');
  const otherTeacher = await createTeacher('other-teacher');
  const six = await createClass('Class 6', 'Maths', teacher.id);
  const seven = await createClass('Class 7', 'Science', otherTeacher.id);
  const [asha, ashaParent] = await createStudent('asha', six);
  const [ravi, raviParent] = await createStudent('ravi', seven);

  return { schoolId, yearId: year.id, admin, teacher, otherTeacher, six, seven, asha, ashaParent, ravi, raviParent };
};

export type TestSchool = Awaited<ReturnType<typeof createSchool>>;

export const createInvoice = (school: TestSchool, studentId: string, amount = 1000) =>
  prisma.feeInvoice.create({
    data: {
      schoolId: school.schoolId,
      academicYearId: school.yearId,
      studentId,
      invoiceNumber: `TEST-${randomUUID()}`,
      totalAmount: amount,
      balanceAmount: amount,
      dueDate: new Date('2027-01-15'),
    },
  });

export const createHomework = (school: TestSchool, place: TestSchool['six'], teacherId: string) =>
  prisma.assignment.create({
    data: {
      schoolId: school.schoolId,
      academicYearId: school.yearId,
      classId: place.id,
      sectionId: place.sectionId,
      subjectId: place.subjectId,
      teacherId,
      title: 'Practice sheet',
      description: 'Questions 1 to 10',
      dueDate: new Date('2027-06-01'),
    },
  });
