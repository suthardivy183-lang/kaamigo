"use client";

import React from "react";
import dynamic from "next/dynamic";
import { MotionConfig } from "motion/react";
import { Toaster } from "sonner";
import { KaamigoProvider } from "@/lib/store";
import { AuthProvider, useAuth } from "@/lib/auth-context";
import { ErrorBoundary } from "@/components/ErrorBoundary";

const AuthModal = dynamic(() =>
  import("@/components/auth/AuthModal").then((mod) => mod.AuthModal)
);

function LazyAuthModalMount() {
  const { isAuthModalOpen } = useAuth();
  if (!isAuthModalOpen) return null;
  return <AuthModal />;
}

export function AppProviders({ children }: { children: React.ReactNode }) {
  return (
    <MotionConfig reducedMotion="user">
      <AuthProvider>
        <KaamigoProvider>
          <ErrorBoundary>{children}</ErrorBoundary>
          <LazyAuthModalMount />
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
