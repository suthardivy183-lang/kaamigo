"use client";

import { useEffect, useState } from "react";

/**
 * Debounces rapid user input (such as live service search queries)
 * to keep filtering smooth and responsive.
 */
export function useDebounce<T>(value: T, delayMs = 180): T {
  const [debouncedValue, setDebouncedValue] = useState<T>(value);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedValue(value);
    }, delayMs);

    return () => window.clearTimeout(timer);
  }, [value, delayMs]);

  return debouncedValue;
}
