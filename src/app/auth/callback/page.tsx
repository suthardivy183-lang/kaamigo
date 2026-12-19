"use client";

import React, { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Loader2, ShieldAlert } from "lucide-react";
import Link from "next/link";
import { supabase } from "@/lib/supabase";

function CallbackContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    async function completeOAuth() {
      const oauthError =
        searchParams.get("error_description") || searchParams.get("error");
      if (oauthError) {
        if (active) setErrorMessage(oauthError);
        return;
      }

      const rawNext = searchParams.get("next") ?? "/";
      const safeNext =
        rawNext.startsWith("/") && !rawNext.startsWith("//") ? rawNext : "/";
      const mode = searchParams.get("mode") === "signup" ? "signed_up" : "signed_in";

      if (!supabase) {
        router.replace("/login?error=google_not_configured");
        return;
      }

      const code = searchParams.get("code");
      if (code) {
        const { error } = await supabase.auth.exchangeCodeForSession(code);
        if (error) {
          if (active) setErrorMessage(error.message);
          return;
        }
      } else {
        const { error } = await supabase.auth.getSession();
        if (error) {
          if (active) setErrorMessage(error.message);
          return;
        }
      }

      const sep = safeNext.includes("?") ? "&" : "?";
      router.replace(`${safeNext}${sep}auth=${mode}`);
    }

    void completeOAuth();
    return () => {
      active = false;
    };
  }, [router, searchParams]);

  if (errorMessage) {
    return (
      <div className="warm-card w-full max-w-md rounded-[28px] p-6 text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#FDF2F4] text-[#BE1E36]">
          <ShieldAlert className="h-6 w-6" />
        </div>
        <h1 className="mt-4 font-heading text-xl font-extrabold text-[#121011]">
          Google sign-in couldn&apos;t finish
        </h1>
        <p className="mt-1.5 text-xs leading-relaxed text-[#64606A]">
          {errorMessage}
        </p>
        <div className="mt-5 flex justify-center gap-2.5">
          <Link
            href="/login"
            className="inline-flex h-10 items-center justify-center rounded-full bg-[#121011] px-5 text-xs font-bold text-white transition hover:bg-[#27242A]"
          >
            Try again
          </Link>
          <Link
            href="/"
            className="inline-flex h-10 items-center justify-center rounded-full border border-black/12 bg-white px-5 text-xs font-bold text-[#121011] transition hover:bg-[#F7F5F2]"
          >
            Back home
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="warm-card flex w-full max-w-sm flex-col items-center rounded-[28px] p-8 text-center">
      <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#BE1E36] font-heading text-lg font-extrabold text-white shadow-md">
        K
      </div>
      <div className="mt-4 flex items-center gap-2 text-sm font-bold text-[#121011]">
        <Loader2 className="h-4 w-4 animate-spin text-[#BE1E36]" />
        <span>Finishing Google sign-in…</span>
      </div>
      <p className="mt-1 text-xs text-[#64606A]">
        Returning you to Kaamigo Adajan
      </p>
    </div>
  );
}

export default function AuthCallbackPage() {
  return (
    <main className="flex min-h-[100dvh] items-center justify-center bg-[#FAF8F5] px-4">
      <Suspense
        fallback={
          <div className="warm-card flex w-full max-w-sm flex-col items-center rounded-[28px] p-8 text-center">
            <Loader2 className="h-6 w-6 animate-spin text-[#BE1E36]" />
            <p className="mt-3 text-xs font-semibold text-[#64606A]">
              Connecting your account…
            </p>
          </div>
        }
      >
        <CallbackContent />
      </Suspense>
    </main>
  );
}
