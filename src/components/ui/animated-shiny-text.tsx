"use client";

import React from "react";
import { cn } from "@/lib/utils";

export interface AnimatedShinyTextProps
  extends React.HTMLAttributes<HTMLSpanElement> {
  shimmerWidth?: number;
}

/**
 * Clean zero-repaint highlight label (avoids continuous 60fps CPU
 * background-position rasterization on mobile browsers).
 */
export function AnimatedShinyText({
  children,
  className,
  ...props
}: AnimatedShinyTextProps) {
  return (
    <span className={cn("inline-flex items-center", className)} {...props}>
      {children}
    </span>
  );
}
