/** Study notes: read, share and remove. */
import { api } from '../lib/api';
import type { NoteFilters, ShareNotePayload, StudyNote } from '../types';

export const materialService = {
  list: async (filters?: NoteFilters): Promise<StudyNote[]> => (await api.get('/materials', { params: filters })).data.data,
  share: async (note: ShareNotePayload): Promise<StudyNote> => (await api.post('/materials', note)).data.data,
  remove: async (id: string): Promise<void> => {
    await api.delete(`/materials/${id}`);
  },
};
