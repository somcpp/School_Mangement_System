import { useEffect, useState } from 'react';
import { nowInIndia } from '../../lib/schoolDay';

/** The Indian time, kept fresh while the page is open. */
export const useNow = () => {
  const [now, setNow] = useState(() => nowInIndia());
  useEffect(() => {
    const timer = setInterval(() => setNow(nowInIndia()), 30_000);
    return () => clearInterval(timer);
  }, []);
  return now;
};
