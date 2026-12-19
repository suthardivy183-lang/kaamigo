"use client";

import React from "react";
import { MotionConfig } from "motion/react";
import { Toaster } from "sonner";
import { KaamigoProvider } from "@/lib/store";
import { ErrorBoundary } from "@/components/ErrorBoundary";

export function AppProviders({ children }: { children: React.ReactNode }) {
  return (
    <MotionConfig reducedMotion="user">
      <KaamigoProvider>
        <ErrorBoundary>{children}</ErrorBoundary>
        <Toaster
          position="top-center"
          richColors
          toastOptions={{
            style: {
              borderRadius: "18px",
              fontFamily: "var(--font-jakarta), system-ui, sans-serif",
            },
          }}
        />
      </KaamigoProvider>
    </MotionConfig>
  );
}
