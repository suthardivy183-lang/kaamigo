import React, { Suspense } from "react";
import type { Metadata } from "next";
import { AuthPageShell } from "@/components/auth/AuthPageShell";

export const metadata: Metadata = {
  title: "Sign in — Kaamigo",
  description: "Sign in to Kaamigo with Google to book verified local pros in Adajan, Surat.",
};

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="min-h-[100dvh] bg-[#FAF8F5]" />}>
      <AuthPageShell initialMode="login" />
    </Suspense>
  );
}
