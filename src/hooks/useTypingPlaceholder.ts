"use client";

import { useEffect, useState } from "react";

/**
 * Smoothly rotates search placeholder suggestions (Urban Company / Swiggy style)
 * when the search input is idle and empty.
 */
export function useRotatingPlaceholder(
  phrases: readonly string[],
  intervalMs = 2600,
  enabled = true
): string {
  const [index, setIndex] = useState(0);

  useEffect(() => {
    if (!enabled || phrases.length <= 1) return;
    const id = window.setInterval(() => {
      setIndex((prev) => (prev + 1) % phrases.length);
    }, intervalMs);
    return () => window.clearInterval(id);
  }, [enabled, intervalMs, phrases.length]);

  return phrases[index % phrases.length] ?? "";
}
