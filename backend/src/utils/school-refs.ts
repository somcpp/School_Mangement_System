/**
 * @file school-refs.ts
 * @description Checks that ids sent by the browser belong to the signed-in user's school.
 */
import { prisma, type Db } from '../db/prisma.js';
import { AppError } from './apiError.js';

export interface SchoolRefs {
  academicYearId?: string | null;
  classId?: string | null;
  sectionId?: string | null;
  subjectId?: string | null;
  teacherId?: string | null;
  parentId?: string | null;
}

/** Throws unless every given id exists in this school. A section must also be in the given class. */
export const assertInSchool = async (
  schoolId: string,
  refs: SchoolRefs,
  db: Db = prisma,
): Promise<void> => {
  const select = { id: true } as const;
  const find = <T>(id: string | null | undefined, name: string, query: (id: string) => Promise<T | null>) =>
    id ? query(id).then((row) => (row ? null : name)) : null;

  const missing = (
    await Promise.all([
      find(refs.academicYearId, 'academic year', (id) => db.academicYear.findFirst({ where: { id, schoolId }, select })),
      find(refs.classId, 'class', (id) => db.class.findFirst({ where: { id, schoolId }, select })),
      find(refs.sectionId, 'section', (id) =>
        db.section.findFirst({ where: { id, schoolId, ...(refs.classId && { classId: refs.classId }) }, select }),
      ),
      find(refs.subjectId, 'subject', (id) => db.subject.findFirst({ where: { id, schoolId }, select })),
      find(refs.teacherId, 'teacher', (id) => db.teacher.findFirst({ where: { id, schoolId }, select })),
      find(refs.parentId, 'parent', (id) => db.parent.findFirst({ where: { id, schoolId }, select })),
    ])
  ).filter(Boolean);

  if (missing.length) throw AppError.badRequest(`The selected ${missing.join(' and ')} was not found in this school`);
};

/** Throws unless every student is actively enrolled in the class, and in the section when given. */
export const assertEnrolled = async (
  schoolId: string,
  place: { classId: string; sectionId?: string; academicYearId?: string },
  studentIds: string[],
  db: Db = prisma,
): Promise<void> => {
  const unique = [...new Set(studentIds)];
  const found = await db.enrollment.findMany({
    where: { schoolId, ...place, status: 'ACTIVE', studentId: { in: unique } },
    select: { studentId: true },
    distinct: ['studentId'],
  });
  if (found.length !== unique.length) {
    throw AppError.badRequest('Some of these students are not in the selected class');
  }
};
