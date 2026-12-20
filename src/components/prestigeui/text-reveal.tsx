"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

type TextRevealProps = {
  text: string;
  className?: string;
  delay?: number;
  as?: "p" | "h1" | "h2" | "h3" | "h4" | "span";
};

function TextReveal({
  text,
  className,
  as: Tag = "p",
}: TextRevealProps) {
  return <Tag className={cn("animate-slide-up-fade", className)}>{text}</Tag>;
}

export { TextReveal, type TextRevealProps };
