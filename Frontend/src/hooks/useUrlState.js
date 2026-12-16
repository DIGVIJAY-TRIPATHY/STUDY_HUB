import { useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';

/**
 * Keeps a piece of UI state (tab, filter, page) in the query string so views are
 * shareable and survive refresh. Setting a value resets `page` unless key is "page".
 */
export function useUrlState(key, fallback = '') {
  const [params, setParams] = useSearchParams();
  const value = params.get(key) ?? fallback;

  const setValue = useCallback(
    (next) => {
      setParams(
        (prev) => {
          const p = new URLSearchParams(prev);
          if (next === '' || next === null || next === undefined || next === fallback) p.delete(key);
          else p.set(key, String(next));
          if (key !== 'page') p.delete('page');
          return p;
        },
        { replace: true },
      );
    },
    [key, fallback, setParams],
  );

  return [value, setValue];
}
