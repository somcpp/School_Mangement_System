/**
 * @file class-results.ts
 * @description Averages from exam marks, as percentages. Worked out with Decimal.
 */
import { Prisma } from '@prisma/client';
import { prisma } from '../../db/prisma.js';

export interface Mark {
  marks: Prisma.Decimal;
  outOf: Prisma.Decimal;
}

/** All marks over all possible marks, with one decimal. Null when there are none. */
export const averageOf = (marks: Mark[]): number | null => {
  const outOf = marks.reduce((sum, m) => sum.plus(m.outOf), new Prisma.Decimal(0));
  if (outOf.isZero()) return null;
  return marks
    .reduce((sum, m) => sum.plus(m.marks), new Prisma.Decimal(0))
    .times(100)
    .dividedBy(outOf)
    .toDecimalPlaces(1)
    .toNumber();
};

const inSection = (sectionId: string): Prisma.StudentWhereInput => ({
  enrollments: { some: { sectionId, status: 'ACTIVE' } },
});

/** The latest exam this year that has marks for a section: averages by subject and by student. */
export const latestSectionResults = async (schoolId: string, classId: string, sectionId: string) => {
  const exam = await prisma.exam.findFirst({
    where: {
      schoolId,
      academicYear: { isCurrent: true },
      subjects: { some: { classId, results: { some: { student: inSection(sectionId) } } } },
    },
    orderBy: { startDate: 'desc' },
    select: {
      name: true,
      subjects: {
        where: { classId },
        select: {
          subjectId: true,
          maxMarks: true,
          results: { where: { student: inSection(sectionId) }, select: { studentId: true, marksObtained: true } },
        },
      },
    },
  });
  if (!exam) return null;

  const marks = exam.subjects.flatMap((paper) =>
    paper.results.map((r) => ({ subjectId: paper.subjectId, studentId: r.studentId, marks: r.marksObtained, outOf: paper.maxMarks })),
  );
  const averages = (key: 'subjectId' | 'studentId') => {
    const groups = new Map<string, Mark[]>();
    for (const m of marks) groups.set(m[key], [...(groups.get(m[key]) ?? []), m]);
    return new Map([...groups].map(([id, list]) => [id, averageOf(list)]));
  };
  return { name: exam.name, average: averageOf(marks), bySubject: averages('subjectId'), byStudent: averages('studentId') };
};
