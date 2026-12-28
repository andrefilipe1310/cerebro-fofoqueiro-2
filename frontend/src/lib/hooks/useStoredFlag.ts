// @path frontend/src/lib/hooks/useStoredFlag.ts
// @owner frontend
// @responsibility Preferência liga/desliga da tela, lembrada neste navegador
import { useCallback, useEffect, useState } from 'react';

export function useStoredFlag(key: string, initial: boolean): [boolean, () => void] {
  const [on, setOn] = useState(initial);

  useEffect(() => {
    const saved = localStorage.getItem(key);
    if (saved) setOn(saved === '1');
  }, [key]);

  const toggle = useCallback(
    () => setOn((current) => {
      localStorage.setItem(key, current ? '0' : '1');
      return !current;
    }),
    [key]
  );
  return [on, toggle];
}
