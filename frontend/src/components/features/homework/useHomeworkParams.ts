/** What is open on the homework page, kept in the address so other screens can link to it. */
import { useSearchParams } from 'react-router-dom';

export const useHomeworkParams = () => {
  const [params, setParams] = useSearchParams();
  /** Opening adds a step to the history, so the back button closes it. */
  const set = (key?: 'open' | 'new' | 'note', value = '1') =>
    setParams(
      (now) => {
        const next = new URLSearchParams(now);
        ['open', 'new', 'note'].forEach((k) => next.delete(k));
        if (key) next.set(key, value);
        return next;
      },
      { replace: !key }
    );
  return {
    openId: params.get('open') ?? undefined,
    isNew: params.has('new'),
    isNote: params.has('note'),
    open: (id: string) => set('open', id),
    startNew: () => set('new'),
    startNote: () => set('note'),
    close: () => set(),
  };
};

export type HomeworkParams = ReturnType<typeof useHomeworkParams>;
