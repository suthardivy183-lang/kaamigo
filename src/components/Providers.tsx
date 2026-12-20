"use client";

import React from "react";
import { MotionConfig } from "motion/react";
import { Toaster } from "sonner";
import { KaamigoProvider } from "@/lib/store";
import { AuthProvider } from "@/lib/auth-context";
import { AuthModal } from "@/components/auth/AuthModal";
import { ErrorBoundary } from "@/components/ErrorBoundary";

export function AppProviders({ children }: { children: React.ReactNode }) {
  return (
    <MotionConfig reducedMotion="user">
      <AuthProvider>
        <KaamigoProvider>
          <ErrorBoundary>{children}</ErrorBoundary>
          <AuthModal />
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
      </AuthProvider>
    </MotionConfig>
  );
}
