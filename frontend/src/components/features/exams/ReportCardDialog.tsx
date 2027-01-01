/**
 * @file ReportCardDialog.tsx
 * @description A report card on screen, with a print button. A second copy waits outside the app so
 * that printing gives the card alone, on white paper, whatever theme is on.
 */
import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { Printer } from 'lucide-react';
import { Button, Dialog, ErrorNote, Loading } from '../../ui';
import { useReportCard } from '../../../hooks';
import type { ReportCardResponse } from '../../../services';
import { ReportCard } from './ReportCard';

const PRINT_ONLY = '@media print { body > *:not([data-paper]) { display: none !important } @page { margin: 14mm } }';

const Paper: React.FC<{ card: ReportCardResponse }> = ({ card }) => {
  useEffect(() => {
    const root = document.documentElement;
    let dark = false;
    const before = () => {
      dark = root.classList.contains('dark');
      root.classList.remove('dark');
    };
    const after = () => void root.classList.toggle('dark', dark);
    window.addEventListener('beforeprint', before);
    window.addEventListener('afterprint', after);
    return () => {
      window.removeEventListener('beforeprint', before);
      window.removeEventListener('afterprint', after);
    };
  }, []);
  return createPortal(
    <div data-paper aria-hidden className="hidden print:block">
      <style>{PRINT_ONLY}</style>
      <ReportCard card={card} />
    </div>,
    document.body,
  );
};

interface Props {
  examId: string;
  studentId: string;
  /** When it is already on the screen. */
  card?: ReportCardResponse;
  onClose: () => void;
}

export const ReportCardDialog: React.FC<Props> = ({ examId, studentId, card: given, onClose }) => {
  const query = useReportCard(given ? undefined : examId, studentId);
  const card = given ?? query.data;
  return (
    <Dialog
      open
      onClose={onClose}
      title="Report card"
      className="max-w-2xl"
      footer={
        <>
          <Button variant="plain" onClick={onClose}>Close</Button>
          <Button onClick={() => window.print()} disabled={!card}><Printer aria-hidden /> Print or save as PDF</Button>
        </>
      }
    >
      {card ? (
        <>
          <ReportCard card={card} />
          <Paper card={card} />
        </>
      ) : query.isError ? (
        <ErrorNote error={query.error} what="the report card" onRetry={() => void query.refetch()} />
      ) : (
        <Loading rows={7} />
      )}
    </Dialog>
  );
};
