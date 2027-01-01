/**
 * @file materials.service.ts
 * @description Study notes. A teacher shares them for a subject they take in a class, and the
 * students of that class and their parents read them.
 */
import { Prisma, UserRole } from '@prisma/client';
import { prisma } from '../../db/prisma.js';
import { AppError } from '../../utils/apiError.js';
import { assertInSchool } from '../../utils/school-refs.js';
import { getFamilyPlaces, type Requester } from '../students/student-access.js';
import { assertTeaches, taughtClassesFilter } from '../teachers/teacher-access.js';
import type { CreateNoteInput, ListNotesFilters } from './materials.schema.js';

const withNames = {
  class: { select: { id: true, name: true } },
  section: { select: { id: true, name: true } },
  subject: { select: { id: true, name: true, code: true } },
  teacher: { select: { id: true, user: { select: { name: true } } } },
} satisfies Prisma.StudyNoteInclude;

/** Notes for these sections, and notes for the whole of their class. */
const readBySections = (sectionIds: string[]): Prisma.StudyNoteWhereInput => ({
  OR: [
    { sectionId: { in: sectionIds } },
    { sectionId: null, class: { sections: { some: { id: { in: sectionIds } } } } },
  ],
});

export class MaterialsService {
  /** Newest first, at most 100. Families get their own sections and teachers the classes they take. */
  static async list(schoolId: string, filters: ListNotesFilters, requester: Requester) {
    const limits: Prisma.StudyNoteWhereInput[] = [];

    const family = await getFamilyPlaces(schoolId, requester, filters.studentId);
    if (family) limits.push(readBySections(family.sectionIds));
    const taught = await taughtClassesFilter(schoolId, requester);
    if (taught) limits.push({ OR: [...taught.OR, { teacher: { userId: requester.userId } }] });
    if (filters.sectionId) limits.push(readBySections([filters.sectionId]));

    return prisma.studyNote.findMany({
      where: { schoolId, classId: filters.classId, subjectId: filters.subjectId, AND: limits },
      include: withNames,
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
  }

  /** When an admin adds a note, it belongs to the teacher who takes that subject. */
  static async create(schoolId: string, requester: Requester, input: CreateNoteInput) {
    const { classId, sectionId, subjectId } = input;
    await assertInSchool(schoolId, { classId, sectionId, subjectId });
    await assertTeaches(schoolId, requester, { classId, sectionId, subjectId });

    const teacher = await prisma.teacher.findFirst({
      where:
        requester.role === UserRole.TEACHER
          ? { schoolId, userId: requester.userId }
          : { schoolId, classSubjects: { some: { schoolId, classId, subjectId } } },
      select: { id: true },
    });
    if (!teacher) throw AppError.badRequest('Choose a teacher for this subject in this class first');

    return prisma.studyNote.create({
      data: {
        schoolId,
        classId,
        sectionId,
        subjectId,
        teacherId: teacher.id,
        title: input.title,
        content: input.content,
        attachmentUrl: input.attachmentUrl,
        attachmentName: input.attachmentUrl && input.attachmentName,
      },
      include: withNames,
    });
  }

  /** A teacher removes their own notes, an admin any note in the school. */
  static async remove(schoolId: string, requester: Requester, id: string) {
    const { count } = await prisma.studyNote.deleteMany({
      where: { id, schoolId, ...(requester.role === UserRole.TEACHER && { teacher: { userId: requester.userId } }) },
    });
    if (!count) throw AppError.notFound('Note not found');
  }
}
