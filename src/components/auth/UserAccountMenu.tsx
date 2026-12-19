"use client";

import React, { useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import {
  CheckCircle2,
  LogIn,
  LogOut,
  Receipt,
  UserPlus,
} from "lucide-react";
import { useAuth } from "@/lib/auth-context";
import { GoogleIcon } from "@/components/auth/GoogleIcon";
import { LiquidButton } from "@/components/ui/liquid-glass-button";

interface UserAccountMenuProps {
  variant?: "hero" | "light";
  onOpenBookings?: () => void;
}

export function UserAccountMenu({
  variant = "light",
  onOpenBookings,
}: UserAccountMenuProps) {
  const { user, isLoading, openAuthModal, signOut } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menuOpen) return;
    function handleOutside(e: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setMenuOpen(false);
      }
    }
    function handleEscape(e: KeyboardEvent) {
      if (e.key === "Escape") setMenuOpen(false);
    }
    document.addEventListener("mousedown", handleOutside);
    window.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      window.removeEventListener("keydown", handleEscape);
    };
  }, [menuOpen]);

  const isHero = variant === "hero";

  if (isLoading) {
    return (
      <div
        className={`h-10 w-20 animate-pulse rounded-full ${
          isHero ? "bg-white/20" : "bg-black/10"
        }`}
      />
    );
  }

  // SIGNED OUT: Crisp Sign In button + Sign Up trigger
  if (!user) {
    if (isHero) {
      return (
        <div className="flex items-center gap-2">
          <LiquidButton
            size="sm"
            type="button"
            onClick={() => openAuthModal("login")}
            className="h-10 rounded-full bg-white px-4 text-xs font-bold text-[#121011] shadow-md hover:bg-[#FAF8F5]"
          >
            <GoogleIcon className="h-3.5 w-3.5" />
            <span>Sign in</span>
          </LiquidButton>
        </div>
      );
    }

    return (
      <button
        type="button"
        onClick={() => openAuthModal("login")}
        className="apple-glass-pill inline-flex h-10 cursor-pointer items-center gap-2 rounded-full px-3.5 text-xs font-bold text-[#121011] transition hover:bg-white active:scale-95"
      >
        <GoogleIcon className="h-3.5 w-3.5 shrink-0" />
        <span>Sign in</span>
      </button>
    );
  }

  const initials = user.name
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? "")
    .join("");

  return (
    <div ref={containerRef} className="relative">
      <motion.button
        type="button"
        whileTap={{ scale: 0.94 }}
        onClick={() => setMenuOpen((prev) => !prev)}
        aria-label={`Account menu for ${user.name}`}
        aria-expanded={menuOpen}
        className={`relative flex h-10 cursor-pointer items-center gap-2 rounded-full pr-3 pl-1 text-left transition ${
          isHero
            ? "border border-white/25 bg-black/35 text-white backdrop-blur-md hover:bg-black/50"
            : "apple-glass-pill text-[#121011] hover:bg-white"
        }`}
      >
        <span className="relative flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-full bg-[#BE1E36] font-heading text-xs font-extrabold text-white ring-2 ring-white/30">
          {user.avatarUrl ? (
            <Image
              src={user.avatarUrl}
              alt={user.name}
              fill
              sizes="32px"
              className="object-cover"
            />
          ) : (
            initials || "K"
          )}
        </span>
        <span className="hidden max-w-[92px] truncate text-xs font-bold sm:inline">
          {user.firstName}
        </span>
        <span
          title="Signed in with Google"
          className="absolute right-0.5 bottom-0.5 h-2.5 w-2.5 rounded-full border-2 border-white bg-[#059669] sm:hidden"
        />
      </motion.button>

      <AnimatePresence>
        {menuOpen && (
          <motion.div
            initial={{ opacity: 0, y: 8, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 6, scale: 0.97 }}
            transition={{ duration: 0.16 }}
            className="apple-glass absolute right-0 z-50 mt-2 w-68 rounded-[24px] p-2.5 text-[#121011]"
          >
            {/* User Identity Header */}
            <div className="flex items-center gap-3 rounded-2xl bg-black/[0.035] p-3">
              <div className="relative flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-full bg-[#BE1E36] font-heading text-sm font-extrabold text-white shadow-xs">
                {user.avatarUrl ? (
                  <Image
                    src={user.avatarUrl}
                    alt={user.name}
                    fill
                    sizes="44px"
                    className="object-cover"
                  />
                ) : (
                  initials || "K"
                )}
              </div>
              <div className="min-w-0 flex-1">
                <div className="truncate font-heading text-sm font-extrabold text-[#121011]">
                  {user.name}
                </div>
                <div className="truncate text-[11px] text-[#64606A]">
                  {user.email}
                </div>
                <span className="mt-1 inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-[#059669]">
                  <CheckCircle2 className="h-3 w-3" />
                  {user.provider.includes("google")
                    ? "Google Verified"
                    : "Verified Account"}
                </span>
              </div>
            </div>

            {/* Quick Actions */}
            <div className="mt-2 space-y-1">
              {onOpenBookings && (
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    onOpenBookings();
                  }}
                  className="flex w-full cursor-pointer items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold text-[#121011] transition hover:bg-black/[0.05]"
                >
                  <Receipt className="h-4 w-4 text-[#64606A]" />
                  <span>My Bookings &amp; Warranties</span>
                </button>
              )}

              <Link
                href="/login"
                onClick={() => setMenuOpen(false)}
                className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold text-[#121011] transition hover:bg-black/[0.05]"
              >
                <LogIn className="h-4 w-4 text-[#64606A]" />
                <span>Switch Google account</span>
              </Link>

              <Link
                href="/signup"
                onClick={() => setMenuOpen(false)}
                className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold text-[#121011] transition hover:bg-black/[0.05]"
              >
                <UserPlus className="h-4 w-4 text-[#64606A]" />
                <span>Create another account</span>
              </Link>

              <div className="my-1 h-px bg-black/[0.06]" />

              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  void signOut();
                }}
                className="flex w-full cursor-pointer items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-bold text-[#BE1E36] transition hover:bg-[#FDF2F4]"
              >
                <LogOut className="h-4 w-4" />
                <span>Sign out</span>
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
