/** Study notes a teacher shares with a class. */
export interface StudyNote {
  id: string;
  classId: string;
  /** Empty when the note is for every section of the class. */
  sectionId: string | null;
  subjectId: string;
  title: string;
  content: string;
  /** One of our files, or a web address. */
  attachmentUrl: string | null;
  attachmentName: string | null;
  createdAt: string;
  class: { id: string; name: string };
  section: { id: string; name: string } | null;
  subject: { id: string; name: string; code: string };
  teacher: { id: string; user: { name: string } };
}

export interface NoteFilters {
  classId?: string;
  sectionId?: string;
  subjectId?: string;
  studentId?: string;
}

export interface ShareNotePayload {
  classId: string;
  sectionId?: string;
  subjectId: string;
  title: string;
  content: string;
  attachmentUrl?: string;
  attachmentName?: string;
}
