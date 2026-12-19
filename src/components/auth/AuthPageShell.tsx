"use client";

import React from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowLeft, CheckCircle2, ShieldCheck, Zap } from "lucide-react";
import { useAuth, type AuthModalMode } from "@/lib/auth-context";
import { AuthCard } from "@/components/auth/AuthCard";

interface AuthPageShellProps {
  initialMode: AuthModalMode;
}

export function AuthPageShell({ initialMode }: AuthPageShellProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user, signOut } = useAuth();

  const rawNext = searchParams.get("next") ?? "/";
  const safeNext =
    rawNext.startsWith("/") && !rawNext.startsWith("//") ? rawNext : "/";
  const errorCode = searchParams.get("error");

  function handleModeSwitch(nextMode: AuthModalMode) {
    const query = safeNext !== "/" ? `?next=${encodeURIComponent(safeNext)}` : "";
    router.replace(`/${nextMode === "signup" ? "signup" : "login"}${query}`);
  }

  return (
    <div className="min-h-[100dvh] bg-[#FAF8F5] text-[#121011]">
      <div className="mx-auto grid min-h-[100dvh] max-w-6xl items-center gap-8 px-4 py-8 sm:px-6 lg:grid-cols-12 lg:px-8">
        {/* Left Editorial Brand Showcase */}
        <section className="bg-kaamigo-hero dark relative hidden min-h-[580px] flex-col justify-between overflow-hidden rounded-[34px] p-8 text-white shadow-[0_28px_70px_-20px_rgba(48,10,18,0.55)] lg:col-span-6 lg:flex">
          <div aria-hidden="true" className="pointer-events-none absolute inset-0">
            <Image
              src="/images/kaamigo-hero-pros.jpg"
              alt="Kaamigo verified neighborhood technicians"
              fill
              priority
              sizes="(min-width: 1024px) 560px, 100vw"
              className="object-cover object-[84%_22%] opacity-80"
            />
            <div
              className="absolute inset-0"
              style={{
                background:
                  "linear-gradient(180deg, rgba(64,12,22,0.88) 0%, rgba(64,12,22,0.45) 42%, rgba(44,8,15,0.92) 100%)",
              }}
            />
          </div>

          <div className="relative z-10">
            <Link
              href="/"
              className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-black/30 px-3.5 py-1.5 text-xs font-semibold text-white backdrop-blur-md transition hover:bg-black/45"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Back to Kaamigo</span>
            </Link>

            <h1 className="mt-7 font-heading text-3xl leading-[1.12] font-extrabold tracking-tight text-white">
              Verified local pros at your doorstep in 10 minutes.
            </h1>
            <p className="mt-2.5 max-w-md text-sm leading-relaxed text-rose-100/90">
              Sign in once with Google to save your Adajan home address, live
              4-digit Start PINs, original shop receipts, and 15-day rework
              warranties.
            </p>
          </div>

          <div className="relative z-10 grid grid-cols-2 gap-3">
            <div className="rounded-2xl border border-white/15 bg-black/35 p-3.5 backdrop-blur-md">
              <div className="flex items-center gap-2 text-xs font-bold text-amber-200">
                <Zap className="h-4 w-4" />
                <span>0% Labor Cut</span>
              </div>
              <p className="mt-1 text-[11px] leading-relaxed text-white/80">
                Pay pros directly via UPI or Cash with honest hardware receipts.
              </p>
            </div>
            <div className="rounded-2xl border border-white/15 bg-black/35 p-3.5 backdrop-blur-md">
              <div className="flex items-center gap-2 text-xs font-bold text-emerald-200">
                <ShieldCheck className="h-4 w-4" />
                <span>15-Day Shield</span>
              </div>
              <p className="mt-1 text-[11px] leading-relaxed text-white/80">
                Free rework protection automatically linked to your account.
              </p>
            </div>
          </div>
        </section>

        {/* Right Auth Card Column */}
        <section className="mx-auto w-full max-w-[440px] lg:col-span-6">
          <div className="mb-4 lg:hidden">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 rounded-full bg-white px-3.5 py-1.5 text-xs font-bold text-[#121011] shadow-xs ring-1 ring-black/8"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Back to Kaamigo</span>
            </Link>
          </div>

          {user && (
            <div className="mb-4 flex items-center justify-between gap-3 rounded-2xl border border-emerald-200 bg-[#ECFDF5] px-4 py-3 text-xs text-emerald-950">
              <div className="flex min-w-0 items-center gap-2.5">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-[#059669]" />
                <div className="min-w-0">
                  <div className="truncate font-bold">
                    Signed in as {user.name}
                  </div>
                  <div className="truncate text-[11px] text-emerald-800">
                    {user.email}
                  </div>
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-1.5">
                <Link
                  href={safeNext}
                  className="rounded-full bg-[#059669] px-3 py-1 text-[11px] font-bold text-white"
                >
                  Continue
                </Link>
                <button
                  type="button"
                  onClick={() => void signOut()}
                  className="rounded-full bg-white px-2.5 py-1 text-[11px] font-bold text-emerald-900 ring-1 ring-emerald-200"
                >
                  Sign out
                </button>
              </div>
            </div>
          )}

          <div className="warm-card rounded-[30px] p-6 sm:p-8">
            <AuthCard
              mode={initialMode}
              onChangeMode={handleModeSwitch}
              nextPath={safeNext}
              initialErrorCode={errorCode}
              onContinueAsGuest={() => router.push(safeNext)}
              layoutIdPrefix="kaamigo-page-auth-tab"
            />
          </div>
        </section>
      </div>
    </div>
  );
}
