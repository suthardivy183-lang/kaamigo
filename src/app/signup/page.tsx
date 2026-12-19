import React, { Suspense } from "react";
import type { Metadata } from "next";
import { AuthPageShell } from "@/components/auth/AuthPageShell";

export const metadata: Metadata = {
  title: "Create account — Kaamigo",
  description: "Sign up for Kaamigo with Google for verified home repairs and 15-day rework protection.",
};

export default function SignupPage() {
  return (
    <Suspense fallback={<div className="min-h-[100dvh] bg-[#FAF8F5]" />}>
      <AuthPageShell initialMode="signup" />
    </Suspense>
  );
}
