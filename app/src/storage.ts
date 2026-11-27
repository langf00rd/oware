import { useCallback, useEffect, useState } from 'react';
import * as SecureStore from 'expo-secure-store';

/**
 * A value kept on the phone (encrypted keychain storage), loaded once and saved on change.
 * `ready` is false until the stored value has been read.
 */
export function useStored<T>(key: string, fallback: T) {
  const [value, setValue] = useState<T>(fallback);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    SecureStore.getItemAsync(key)
      .then((raw) => raw && setValue(JSON.parse(raw)))
      .catch(() => {}) // unreadable or missing: keep the fallback
      .finally(() => setReady(true));
  }, [key]);

  const save = useCallback(
    (next: T | null) => {
      setValue(next ?? fallback);
      const write = next === null ? SecureStore.deleteItemAsync(key) : SecureStore.setItemAsync(key, JSON.stringify(next));
      write.catch(() => {});
    },
    // The fallback is a constant for each caller.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [key],
  );

  return [value, save, ready] as const;
}
