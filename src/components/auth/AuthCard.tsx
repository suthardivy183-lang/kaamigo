"use client";

import React, { useMemo, useState } from "react";
import { motion } from "motion/react";
import {
  AlertCircle,
  Check,
  Copy,
  KeyRound,
  Loader2,
  Mail,
  ShieldCheck,
  User,
} from "lucide-react";
import { useAuth, type AuthModalMode } from "@/lib/auth-context";
import { GoogleIcon } from "@/components/auth/GoogleIcon";
import { LiquidButton } from "@/components/ui/liquid-glass-button";

const OAUTH_ERROR_LABELS: Record<string, string> = {
  cancelled: "Google sign-in was cancelled. You can try again anytime.",
  invalid_state:
    "Your sign-in session expired before returning from Google. Please try again.",
  google_not_configured:
    "Google OAuth credentials are not configured yet on this server.",
  token_exchange_failed:
    "Google rejected the token exchange. Double-check GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, and your Authorized Redirect URI.",
  profile_fetch_failed:
    "Signed in with Google, but couldn't read your profile details. Please try again.",
  missing_profile_fields:
    "Your Google account did not return an email address.",
  oauth_network_error:
    "Network error while contacting Google. Please check your connection and retry.",
  oauth_failed: "Google sign-in couldn't be completed. Please try again.",
};

interface AuthCardProps {
  mode: AuthModalMode;
  onChangeMode: (mode: AuthModalMode) => void;
  nextPath?: string;
  initialErrorCode?: string | null;
  onContinueAsGuest?: () => void;
  layoutIdPrefix?: string;
}

export function AuthCard({
  mode,
  onChangeMode,
  nextPath,
  initialErrorCode,
  onContinueAsGuest,
  layoutIdPrefix = "kaamigo-auth-tab",
}: AuthCardProps) {
  const {
    providers,
    isGoogleReady,
    signInWithGoogle,
    signInWithEmail,
    signUpWithEmail,
  } = useAuth();

  const [isGooglePending, setIsGooglePending] = useState(false);
  const [isEmailPending, setIsEmailPending] = useState(false);
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [formError, setFormError] = useState<string | null>(
    initialErrorCode
      ? OAUTH_ERROR_LABELS[initialErrorCode] ?? OAUTH_ERROR_LABELS.oauth_failed
      : null
  );
  const [showSetupHint, setShowSetupHint] = useState(
    initialErrorCode === "google_not_configured"
  );
  const [copiedUri, setCopiedUri] = useState(false);

  const callbackUri = useMemo(() => {
    if (typeof window === "undefined") {
      return "http://localhost:3000/api/auth/google/callback";
    }
    return `${window.location.origin}/api/auth/google/callback`;
  }, []);

  const isSignup = mode === "signup";

  async function handleGoogleClick() {
    setFormError(null);
    setIsGooglePending(true);
    const result = await signInWithGoogle(mode, nextPath);
    if (!result.ok) {
      setIsGooglePending(false);
      if (result.reason === "not_configured") {
        setShowSetupHint(true);
        setFormError(result.message ?? OAUTH_ERROR_LABELS.google_not_configured);
      } else {
        setFormError(result.message ?? OAUTH_ERROR_LABELS.oauth_failed);
      }
    }
  }

  async function handleEmailSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);

    if (!email.trim() || !password) {
      setFormError("Please enter your email and password.");
      return;
    }
    if (isSignup && fullName.trim().length < 2) {
      setFormError("Please enter your full name to create an account.");
      return;
    }
    if (password.length < 6) {
      setFormError("Password must be at least 6 characters.");
      return;
    }

    setIsEmailPending(true);
    const result = isSignup
      ? await signUpWithEmail(fullName, email, password)
      : await signInWithEmail(email, password);
    setIsEmailPending(false);

    if (!result.ok) {
      setFormError(result.message ?? "Authentication failed. Please try again.");
    }
  }

  async function handleCopyCallbackUri() {
    try {
      await navigator.clipboard.writeText(callbackUri);
      setCopiedUri(true);
      window.setTimeout(() => setCopiedUri(false), 1800);
    } catch {
      // Clipboard blocked
    }
  }

  return (
    <div className="w-full">
      {/* Brand Mark + Dynamic Heading */}
      <div className="flex items-center gap-2.5">
        <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#BE1E36] font-heading text-sm font-black tracking-tighter text-white shadow-sm">
          K
        </span>
        <div>
          <span className="font-heading text-base font-extrabold tracking-tight text-[#121011]">
            Kaamigo
          </span>
          <span className="ml-1.5 rounded-full bg-[#FDF2F4] px-2 py-0.5 text-[10px] font-bold text-[#BE1E36]">
            Adajan, Surat
          </span>
        </div>
      </div>

      <h2 className="mt-4 font-heading text-2xl font-extrabold tracking-tight text-[#121011]">
        {isSignup ? "Create your Kaamigo account" : "Welcome back"}
      </h2>
      <p className="mt-1 text-xs leading-relaxed text-[#64606A]">
        {isSignup
          ? "Book verified local pros in 1 tap, track live Start PINs, and save all 15-day warranty receipts."
          : "Sign in with Google to access your Adajan bookings, digital receipts, and active warranties."}
      </p>

      {/* Animated Login / Sign Up Segmented Switch */}
      <div className="relative mt-5 grid grid-cols-2 rounded-2xl bg-[#F2EFEA] p-1">
        {(
          [
            { id: "login", label: "Sign in" },
            { id: "signup", label: "Sign up" },
          ] as const
        ).map((tab) => {
          const active = mode === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                setFormError(null);
                onChangeMode(tab.id);
              }}
              className={`relative z-10 flex h-9 cursor-pointer items-center justify-center rounded-xl text-xs font-bold transition-colors ${
                active ? "text-[#121011]" : "text-[#64606A] hover:text-[#121011]"
              }`}
            >
              {active && (
                <motion.span
                  layoutId={layoutIdPrefix}
                  transition={{ type: "spring", stiffness: 420, damping: 32 }}
                  className="absolute inset-0 -z-10 rounded-xl bg-white shadow-xs"
                />
              )}
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Primary Google OAuth CTA */}
      <div className="mt-5">
        <motion.button
          type="button"
          whileHover={{ y: -1 }}
          whileTap={{ scale: 0.985 }}
          disabled={isGooglePending}
          onClick={() => void handleGoogleClick()}
          className="group relative flex h-12 w-full cursor-pointer items-center justify-center gap-3 rounded-2xl border border-black/12 bg-white px-4 text-sm font-bold text-[#121011] shadow-[0_8px_24px_-10px_rgba(18,16,17,0.18)] transition hover:border-black/25 hover:bg-[#FCFBFA] disabled:cursor-not-allowed disabled:opacity-65"
        >
          {isGooglePending ? (
            <Loader2 className="h-4.5 w-4.5 animate-spin text-[#BE1E36]" />
          ) : (
            <GoogleIcon className="h-5 w-5 shrink-0" />
          )}
          <span>
            {isGooglePending
              ? "Redirecting to Google…"
              : isSignup
                ? "Sign up with Google"
                : "Continue with Google"}
          </span>
          {isGoogleReady && !isGooglePending && (
            <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-[#059669]">
              Instant
            </span>
          )}
        </motion.button>
      </div>

      {/* Inline Error Banner */}
      {formError && (
        <div
          role="alert"
          className="mt-3.5 flex items-start gap-2.5 rounded-2xl border border-rose-200 bg-[#FDF2F4] p-3 text-xs text-[#9A1429]"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#BE1E36]" />
          <span className="leading-relaxed font-medium">{formError}</span>
        </div>
      )}

      {/* Honest Google OAuth Configuration Guide (only shown when env vars are missing) */}
      {showSetupHint && !isGoogleReady && (
        <div className="mt-3.5 rounded-2xl border border-amber-200/80 bg-[#FFFBEB] p-3.5 text-left text-[11px] text-amber-950">
          <div className="flex items-center justify-between gap-2">
            <span className="font-extrabold text-amber-900">
              Enable Live Google Sign-In (2-Min Setup)
            </span>
            <span className="rounded-full bg-amber-200/60 px-2 py-0.5 text-[10px] font-bold text-amber-900">
              .env.local
            </span>
          </div>
          <ol className="mt-2 list-decimal space-y-1.5 pl-4 leading-relaxed text-amber-900/90">
            <li>
              In Google Cloud Console → <strong>APIs &amp; Services → Credentials</strong>, create an <strong>OAuth 2.0 Web Client</strong>.
            </li>
            <li>
              Add this Authorized Redirect URI:
              <div className="mt-1 flex items-center justify-between gap-1.5 rounded-xl border border-amber-300/70 bg-white px-2.5 py-1.5 font-mono text-[10px] text-[#121011]">
                <span className="truncate">{callbackUri}</span>
                <button
                  type="button"
                  onClick={() => void handleCopyCallbackUri()}
                  className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-[#F2EFEA] px-2 py-0.5 font-sans text-[10px] font-bold text-[#121011] hover:bg-[#E8E4DF]"
                >
                  {copiedUri ? (
                    <>
                      <Check className="h-3 w-3 text-[#059669]" />
                      Copied
                    </>
                  ) : (
                    <>
                      <Copy className="h-3 w-3" />
                      Copy
                    </>
                  )}
                </button>
              </div>
            </li>
            <li>
              Set <code className="font-mono font-bold">GOOGLE_CLIENT_ID</code> and{" "}
              <code className="font-mono font-bold">GOOGLE_CLIENT_SECRET</code> in{" "}
              <code className="font-mono">.env.local</code> (or Vercel Environment Variables) and restart.
            </li>
          </ol>
        </div>
      )}

      {/* Optional Email + Password Section (Active when Supabase Auth is configured) */}
      {providers.supabaseAuth && (
        <>
          <div className="my-5 flex items-center gap-3">
            <span className="h-px flex-1 bg-black/[0.08]" />
            <span className="text-[11px] font-semibold text-[#64606A]">
              or with email
            </span>
            <span className="h-px flex-1 bg-black/[0.08]" />
          </div>

          <form onSubmit={(e) => void handleEmailSubmit(e)} className="space-y-3">
            {isSignup && (
              <div className="relative">
                <User className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#64606A]" />
                <input
                  type="text"
                  autoComplete="name"
                  placeholder="Full name"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="h-11 w-full rounded-xl border border-black/10 bg-[#FAF8F5] pr-3.5 pl-10 text-base font-semibold text-[#121011] placeholder:text-[#64606A] focus:border-[#121011] focus:bg-white focus:outline-none sm:text-xs"
                />
              </div>
            )}

            <div className="relative">
              <Mail className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#64606A]" />
              <input
                type="email"
                autoComplete="email"
                placeholder="Email address"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="h-11 w-full rounded-xl border border-black/10 bg-[#FAF8F5] pr-3.5 pl-10 text-base font-semibold text-[#121011] placeholder:text-[#64606A] focus:border-[#121011] focus:bg-white focus:outline-none sm:text-xs"
              />
            </div>

            <div className="relative">
              <KeyRound className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#64606A]" />
              <input
                type="password"
                autoComplete={isSignup ? "new-password" : "current-password"}
                placeholder={isSignup ? "Create a password (min 6 chars)" : "Password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="h-11 w-full rounded-xl border border-black/10 bg-[#FAF8F5] pr-3.5 pl-10 text-base font-semibold text-[#121011] placeholder:text-[#64606A] focus:border-[#121011] focus:bg-white focus:outline-none sm:text-xs"
              />
            </div>

            <LiquidButton
              type="submit"
              size="lg"
              disabled={isEmailPending}
              className="h-11 w-full bg-white/80 font-heading text-xs font-bold text-[#121011]"
            >
              {isEmailPending ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : isSignup ? (
                "Create account"
              ) : (
                "Sign in with email"
              )}
            </LiquidButton>
          </form>
        </>
      )}

      {/* Privacy Reassurance + Guest Option */}
      <div className="mt-5 flex flex-col gap-2.5 border-t border-black/[0.06] pt-4">
        <div className="flex items-center gap-2 text-[11px] text-[#64606A]">
          <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-[#059669]" />
          <span>
            We only use your Google name &amp; email to identify your bookings and
            15-day warranties.
          </span>
        </div>

        {onContinueAsGuest && (
          <button
            type="button"
            onClick={onContinueAsGuest}
            className="text-center text-xs font-semibold text-[#64606A] underline-offset-4 transition hover:text-[#121011] hover:underline"
          >
            Continue browsing as guest
          </button>
        )}
      </div>
    </div>
  );
}
