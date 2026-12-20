"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

export interface RotatingWordsProps {
  words: string[];
  interval?: number;
  width?: "fit" | "longest";
  className?: string;
  onChange?: (index: number) => void;
}

/**
 * Lightweight zero-reflow rotating word pill (pauses when tab is hidden,
 * avoids ResizeObserver layout thrashing and per-character motion springs).
 */
export function RotatingWords({
  words,
  interval = 2800,
  className,
  onChange,
}: RotatingWordsProps) {
  const [index, setIndex] = React.useState(0);
  const count = words.length;

  React.useEffect(() => {
    if (count <= 1) return;
    const id = window.setInterval(() => {
      if (document.visibilityState === "hidden") return;
      setIndex((prev) => {
        const next = (prev + 1) % count;
        onChange?.(next);
        return next;
      });
    }, interval);
    return () => window.clearInterval(id);
  }, [count, interval, onChange]);

  const word = words[index % Math.max(1, count)] ?? "";

  return (
    <span
      key={word}
      className={cn(
        "animate-slide-up-fade inline-block whitespace-nowrap",
        className
      )}
    >
      {word}
    </span>
  );
}
