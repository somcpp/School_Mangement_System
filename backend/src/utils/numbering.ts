/**
 * @file numbering.ts
 * @description Invoice and receipt numbers. Each school counts from 1 every school year.
 */
import type { Db } from '../db/prisma.js';
import { schoolYearStart } from './dates.js';

/**
 * Takes the next `count` numbers. The database adds to the counter in one step and holds it until
 * the transaction ends, so two people working at once never get the same number.
 */
export const takeNumbers = async (
  tx: Db,
  schoolId: string,
  kind: 'INV' | 'REC',
  count = 1,
): Promise<string[]> => {
  const year = schoolYearStart();
  const { last } = await tx.numberSequence.upsert({
    where: { schoolId_kind_year: { schoolId, kind, year } },
    create: { schoolId, kind, year, last: count },
    update: { last: { increment: count } },
  });
  return Array.from({ length: count }, (_, i) => `${kind}-${year}-${String(last - count + 1 + i).padStart(5, '0')}`);
};
