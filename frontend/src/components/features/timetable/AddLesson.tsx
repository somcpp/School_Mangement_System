/** Adds one lesson to a class's week. The server refuses a clash and says what it clashes with. */
import React, { useState } from 'react';
import { useAcademicYears, useCreateTimetableEntry, useSubjects, useTeachers } from '../../../hooks';
import { SCHOOL_DAYS, type DayOfWeek } from '../../../services';
import { errorMessage } from '../../../lib/api';
import { Button, Dialog, ErrorNote, Loading, SelectField, TextField, toast } from '../../ui';
import { dayName } from './days';
import type { NewSlot } from './WeekView';

interface AddLessonProps {
  place: { classId: string; sectionId: string; name: string };
  slot?: NewSlot;
  onClose: () => void;
}

export const AddLesson: React.FC<AddLessonProps> = ({ place, slot, onClose }) => {
  const years = useAcademicYears();
  const subjects = useSubjects();
  const teachers = useTeachers();
  const create = useCreateTimetableEntry();
  const [problem, setProblem] = useState<string | null>(null);
  const year = years.data?.find((y) => y.isCurrent);
  const failed = [years, subjects, teachers].find((q) => q.error);

  const submit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const text = (name: string) => String(form.get(name) ?? '').trim();
    if (!year) return setProblem('There is no current school year. Add one in Classes first.');
    if (text('end') <= text('start')) return setProblem('The lesson must end after it starts.');
    setProblem(null);
    create.mutate(
      {
        academicYearId: year.id,
        classId: place.classId,
        sectionId: place.sectionId,
        subjectId: text('subject'),
        teacherId: text('teacher') || undefined,
        dayOfWeek: text('day') as DayOfWeek,
        periodNumber: Number(text('period')),
        startTime: text('start'),
        endTime: text('end'),
        roomNumber: text('room') || undefined,
      },
      {
        onSuccess: () => {
          toast.ok(`Lesson added to ${dayName(text('day'))}`);
          onClose();
        },
        onError: (error) => setProblem(errorMessage(error)),
      }
    );
  };

  return (
    <Dialog
      open
      onClose={onClose}
      title={`Add a lesson for ${place.name}`}
      description="It repeats every week this school year."
      footer={
        <>
          <Button variant="quiet" onClick={onClose}>Cancel</Button>
          <Button type="submit" form="add-lesson" busy={create.isPending} disabled={!subjects.data?.length || !teachers.data}>Add lesson</Button>
        </>
      }
    >
      {failed ? (
        <ErrorNote error={failed.error} what="subjects and teachers" onRetry={() => void failed.refetch()} />
      ) : !subjects.data || !teachers.data || years.isLoading ? (
        <Loading rows={5} />
      ) : (
        <form id="add-lesson" onSubmit={submit} className="grid grid-cols-2 gap-3">
          <SelectField className="col-span-2" label="Subject" name="subject" required hint={subjects.data.length ? undefined : 'Add subjects in Classes first.'}>
            {subjects.data.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </SelectField>
          <SelectField className="col-span-2" label="Teacher" name="teacher" defaultValue="">
            <option value="">No teacher yet</option>
            {teachers.data.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
          </SelectField>
          <SelectField label="Day" name="day" defaultValue={slot?.day}>
            {SCHOOL_DAYS.map((d) => <option key={d} value={d}>{dayName(d)}</option>)}
          </SelectField>
          <TextField label="Period" name="period" type="number" min={1} max={12} required defaultValue={slot?.number ?? 1} />
          <TextField label="Starts" name="start" type="time" required defaultValue={slot?.start ?? '08:30'} />
          <TextField label="Ends" name="end" type="time" required defaultValue={slot?.end ?? '09:15'} />
          <TextField className="col-span-2" label="Room, if there is one" name="room" maxLength={30} />
          {problem && <p role="alert" className="col-span-2 rounded-lg bg-risk-soft px-3 py-2 text-sm text-risk">{problem}</p>}
        </form>
      )}
    </Dialog>
  );
};
