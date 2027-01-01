/**
 * @file timetable.service.ts
 * @description Timetable schedule service for classes, sections, and teachers.
 */

import { prisma } from '../../db/prisma.js';
import { assertInSchool } from '../../utils/school-refs.js';
import { AppError } from '../../utils/apiError.js';
import { CreateTimetableEntryInput } from './timetable.schema.js';
import { Prisma } from '@prisma/client';

export class TimetableService {
  /**
   * Create a new timetable entry
   */
  static async createEntry(schoolId: string, input: CreateTimetableEntryInput) {
    const { academicYearId, classId, sectionId, subjectId, teacherId } = input;
    await assertInSchool(schoolId, { academicYearId, classId, sectionId, subjectId, teacherId });
    await this.assertFree(schoolId, input);

    return prisma.timetable.create({
      data: {
        schoolId,
        academicYearId: input.academicYearId,
        classId: input.classId,
        sectionId: input.sectionId,
        subjectId: input.subjectId,
        teacherId: input.teacherId || null,
        dayOfWeek: input.dayOfWeek,
        periodNumber: input.periodNumber,
        startTime: input.startTime,
        endTime: input.endTime,
        roomNumber: input.roomNumber || null,
      },
      include: {
        subject: { select: { name: true, code: true } },
        teacher: { include: { user: { select: { name: true } } } },
        class: { select: { name: true } },
        section: { select: { name: true } },
      },
    });
  }

  /** A class can have only one lesson at a time, and so can a teacher. */
  private static async assertFree(schoolId: string, input: CreateTimetableEntryInput) {
    const { academicYearId, sectionId, teacherId, dayOfWeek } = input;
    const sameDay = await prisma.timetable.findMany({
      where: { schoolId, academicYearId, dayOfWeek, OR: [{ sectionId }, ...(teacherId ? [{ teacherId }] : [])] },
      select: {
        sectionId: true,
        startTime: true,
        endTime: true,
        subject: { select: { name: true } },
        class: { select: { name: true } },
        section: { select: { name: true } },
      },
    });
    const at = (time: string) => time.padStart(5, '0');
    const clash = sameDay.find((e) => at(e.startTime) < at(input.endTime) && at(input.startTime) < at(e.endTime));
    if (!clash) return;
    throw AppError.conflict(
      clash.sectionId === sectionId
        ? `This class already has ${clash.subject.name} from ${clash.startTime} to ${clash.endTime}`
        : `This teacher is with ${clash.class.name} ${clash.section.name} from ${clash.startTime} to ${clash.endTime}`
    );
  }

  /**
   * Get weekly timetable grouped by day of week
   */
  static async getTimetable(
    schoolId: string,
    filters: {
      classId?: string;
      sectionId?: string;
      teacherId?: string;
      academicYearId?: string;
    }
  ) {
    const where: Prisma.TimetableWhereInput = { schoolId };

    if (filters.classId) where.classId = filters.classId;
    if (filters.sectionId) where.sectionId = filters.sectionId;
    if (filters.teacherId) where.teacherId = filters.teacherId;
    // This school year unless another is asked for, so old and new weeks never mix
    if (filters.academicYearId) where.academicYearId = filters.academicYearId;
    else where.academicYear = { isCurrent: true };

    const entries = await prisma.timetable.findMany({
      where,
      orderBy: [{ dayOfWeek: 'asc' }, { periodNumber: 'asc' }],
      include: {
        subject: { select: { id: true, name: true, code: true } },
        teacher: { include: { user: { select: { id: true, name: true } } } },
        class: { select: { id: true, name: true } },
        section: { select: { id: true, name: true } },
      },
    });

    // Group by Day of Week
    const schedule: Record<string, typeof entries> = {
      MONDAY: [],
      TUESDAY: [],
      WEDNESDAY: [],
      THURSDAY: [],
      FRIDAY: [],
      SATURDAY: [],
    };

    entries.forEach((entry) => {
      if (schedule[entry.dayOfWeek]) {
        schedule[entry.dayOfWeek].push(entry);
      }
    });

    return schedule;
  }

  /**
   * Delete a timetable entry
   */
  static async deleteEntry(schoolId: string, id: string) {
    const entry = await prisma.timetable.findFirst({ where: { id, schoolId } });
    if (!entry) throw AppError.notFound('Timetable entry not found');

    await prisma.timetable.delete({ where: { id } });
    return { success: true };
  }
}
