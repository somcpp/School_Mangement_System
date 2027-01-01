/**
 * @file dates.ts
 * @description School dates in Indian time. A date is midnight UTC of that calendar day, which
 * is how PostgreSQL `date` columns are read and written.
 */
export const todayInIndia = (now = new Date()) =>
  new Date(now.toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' }));

/** The school year starts in April: January 2027 belongs to 2026. */
export const schoolYearStart = (date = todayInIndia()) =>
  date.getUTCMonth() >= 3 ? date.getUTCFullYear() : date.getUTCFullYear() - 1;

/** The school year running now, ready to save as a new AcademicYear. */
export const currentSchoolYear = (date = todayInIndia()) => {
  const start = schoolYearStart(date);
  return {
    name: `${start}-${start + 1}`,
    startDate: new Date(Date.UTC(start, 3, 1)),
    endDate: new Date(Date.UTC(start + 1, 2, 31)),
  };
};
