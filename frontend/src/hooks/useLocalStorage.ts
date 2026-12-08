import { useEffect, useState } from "react"

function readStorage<T>(key: string): T | undefined {
  try {
    const item = window.localStorage.getItem(key);
    return item ? (JSON.parse(item) as T) : undefined;
  } catch (error) {
    console.warn(`Error reading localStorage key "${key}":`, error);
    return undefined;
  }
}

/**
 * useState that is saved to localStorage.
 *
 * `normalize` runs once on mount with whatever was saved (or undefined) and returns the
 * value to start from, so stale or malformed saves can be repaired before the first render.
 *
 * The setter is React's own, so functional updates always see the latest value; the
 * value is written to storage after each change.
 */
export function useLocalStorage<T>(
  key: string,
  initialValue: T | (() => T),
  normalize?: (stored: unknown) => T,
): [T, React.Dispatch<React.SetStateAction<T>>] {
  const [value, setValue] = useState<T>(() => {
    const stored = readStorage<unknown>(key);
    if (normalize) return normalize(stored);
    if (stored !== undefined) return stored as T;
    return initialValue instanceof Function ? initialValue() : initialValue;
  });

  useEffect(() => {
    try {
      window.localStorage.setItem(key, JSON.stringify(value));
    } catch (error) {
      console.warn(`Error setting localStorage key "${key}":`, error);
    }
  }, [key, value]);

  return [value, setValue];
}
