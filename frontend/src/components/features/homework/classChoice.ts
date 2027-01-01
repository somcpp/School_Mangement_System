/** Which class and subject something is for, picked from one list instead of three. */
import type { ClassItem } from '../../../types';

export interface ClassChoice {
  key: string;
  name: string;
  classId: string;
  /** Empty when it is for every section. */
  sectionId?: string;
  subjectId: string;
}

/** Each subject this teacher takes, once per section. `wholeClass` adds "all sections" choices. */
export const classChoices = (classes: ClassItem[], wholeClass = false): ClassChoice[] =>
  classes.flatMap((cls) =>
    (cls.classSubjects ?? []).flatMap(({ subject }) => {
      const choice = (sectionId: string | undefined, place: string): ClassChoice => ({
        key: `${cls.id}:${sectionId ?? 'all'}:${subject.id}`,
        name: `${cls.name}${place}, ${subject.name}`,
        classId: cls.id,
        sectionId,
        subjectId: subject.id,
      });
      const sections = cls.sections.map((s) => choice(s.id, ` ${s.name}`));
      return wholeClass && sections.length > 1 ? [choice(undefined, ', all sections'), ...sections] : sections;
    })
  );
