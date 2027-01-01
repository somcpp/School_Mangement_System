/**
 * @file ReportCard.tsx
 * @description The report card as it goes on paper. Only what the school has on record.
 */
import React from 'react';
import type { ReportCardResponse } from '../../../services';

const line = 'border border-border-dark px-3 py-2';

export const ReportCard: React.FC<{ card: ReportCardResponse }> = ({ card }) => {
  const { school, student, exam, summary } = card;
  const facts = [
    ['Name', student.name],
    ['Class', `${student.className}, section ${student.sectionName}`],
    ['Admission number', student.admissionNo],
    ['Roll number', student.rollNumber],
  ].filter(([, value]) => value);
  return (
    <article className="text-sm">
      <header className="border-b-2 border-strong pb-3 text-center">
        <h3 className="text-xl font-bold">{school.name}</h3>
        {school.address && <p className="text-xs text-muted">{school.address}</p>}
        <p className="mt-2 font-semibold text-heading">{exam.name} report card, {exam.academicYear}</p>
      </header>
      <dl className="my-4 grid gap-x-6 gap-y-1.5 sm:grid-cols-2 print:grid-cols-2">
        {facts.map(([name, value]) => (
          <div key={name} className="flex gap-2"><dt className="w-32 shrink-0 text-muted">{name}</dt><dd className="font-semibold">{value}</dd></div>
        ))}
      </dl>
      <table className="w-full border-collapse text-left">
        <thead>
          <tr className="bg-second-soft text-heading">
            <th scope="col" className={line}>Subject</th>
            <th scope="col" className={`${line} text-right`}>Out of</th>
            <th scope="col" className={`${line} text-right`}>Marks</th>
            <th scope="col" className={`${line} text-center`}>Grade</th>
          </tr>
        </thead>
        <tbody>
          {card.results.map((r) => (
            <tr key={r.subjectName}>
              <th scope="row" className={`${line} font-semibold`}>
                {r.subjectName}
                {r.remarks && <span className="block text-xs font-normal text-muted">{r.remarks}</span>}
              </th>
              <td className={`${line} text-right`}>{r.maxMarks}</td>
              <td className={`${line} text-right font-semibold`}>{r.marksObtained}</td>
              <td className={`${line} text-center`}>{r.grade}{r.status === 'FAILED' && ', below pass'}</td>
            </tr>
          ))}
          <tr className="bg-second-soft font-bold text-heading">
            <th scope="row" className={line}>Total</th>
            <td className={`${line} text-right`}>{summary.totalMaxMarks}</td>
            <td className={`${line} text-right`}>{summary.totalMarksObtained}</td>
            <td className={`${line} text-center`}>{summary.overallPercentage}%, {summary.overallGrade}</td>
          </tr>
        </tbody>
      </table>
      {card.withoutMarks.length > 0 && <p className="mt-2 text-xs text-muted">No marks recorded: {card.withoutMarks.join(', ')}.</p>}
      <p className="mt-2 text-xs text-muted">Grades: A+ 90 and above, A 80, B+ 70, B 60, C 50, D 40, F below 40.</p>
      <footer className="mt-14 hidden grid-cols-3 gap-8 text-center text-xs text-muted print:grid">
        {['Class teacher', 'Principal', 'Parent'].map((who) => <span key={who} className="border-t border-border-dark pt-1.5">{who}</span>)}
      </footer>
    </article>
  );
};
