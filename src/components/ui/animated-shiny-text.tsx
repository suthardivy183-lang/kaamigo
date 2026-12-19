"use client";

import React from "react";
import { cn } from "@/lib/utils";

export interface AnimatedShinyTextProps
  extends React.HTMLAttributes<HTMLSpanElement> {
  shimmerWidth?: number;
}

/**
 * 21st.dev / Magic UI AnimatedShinyText — metallic light sweep across
 * status pills and highlight labels.
 */
export function AnimatedShinyText({
  children,
  className,
  shimmerWidth = 100,
  ...props
}: AnimatedShinyTextProps) {
  return (
    <span
      style={
        {
          "--shiny-width": `${shimmerWidth}px`,
        } as React.CSSProperties
      }
      className={cn(
        "animate-shiny-text inline-flex items-center bg-clip-text bg-no-repeat [background-position:0_0] [background-size:var(--shiny-width)_100%]",
        "bg-gradient-to-r from-transparent via-current/90 via-50% to-transparent",
        className
      )}
      {...props}
    >
      {children}
    </span>
  );
}
