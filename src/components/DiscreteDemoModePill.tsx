"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Home,
  LayoutDashboard,
  RotateCcw,
  Smartphone,
  TimerOff,
  Wrench,
  X,
  Zap,
} from "lucide-react";
import { useKaamigoStore } from "@/lib/store";

/**
 * Stealth Expo Demo Drawer — opens ONLY when clicking the tiny bottom-right ⚡ icon
 * or pressing Shift + D so both /customer and /partner remain 100% authentic consumer/partner apps.
 */
export function DiscreteDemoModePill() {
  const pathname = usePathname();
  const isDarkSurface = pathname?.startsWith("/partner") ?? false;

  const {
    demoSettings,
    setDemoSpeedMode,
    triggerGhostExpiryCountdown,
    resetDemoData,
  } = useKaamigoStore();

  const [isOpen, setIsOpen] = useState(false);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.shiftKey && event.key.toLowerCase() === "d") {
        const tag = (event.target as HTMLElement | null)?.tagName;
        if (tag === "INPUT" || tag === "TEXTAREA") return;
        event.preventDefault();
        setIsOpen((prev) => !prev);
      } else if (event.key === "Escape") {
        setIsOpen(false);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  return (
    <div className="fixed right-3 bottom-[calc(4.75rem+env(safe-area-inset-bottom))] z-50 flex flex-col items-end sm:bottom-3">
      {isOpen && (
        <div className="animate-slide-up-fade mb-2 w-72 rounded-2xl border border-white/70 bg-white/90 p-3.5 text-[#09090B] shadow-2xl backdrop-blur-2xl backdrop-saturate-150">
          <div className="flex items-center justify-between border-b border-[#E4E4E7] pb-2.5">
            <div className="flex items-center gap-1.5 text-xs font-bold text-[#09090B]">
              <Zap className="h-3.5 w-3.5 text-[#BE1E36]" />
              <span>Stealth Expo Controls</span>
            </div>
            <button
              type="button"
              onClick={() => setIsOpen(false)}
              aria-label="Close stealth demo controls"
              className="rounded-lg p-1 text-[#52525B] hover:bg-[#F3F4F6] hover:text-[#09090B]"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>

          {/* 1. Fast-Forward Timer & 5s Ghost Expiry Controls */}
          <div className="mt-3 space-y-2">
            <button
              type="button"
              onClick={() =>
                void setDemoSpeedMode(!demoSettings.demo_speed_mode)
              }
              className={`flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-xs font-semibold transition ${
                demoSettings.demo_speed_mode
                  ? "bg-amber-50 text-amber-900 ring-1 ring-amber-300"
                  : "bg-[#F3F4F6] text-[#09090B] hover:bg-[#E5E7EB]"
              }`}
            >
              <span className="inline-flex items-center gap-1.5">
                <Zap className="h-3.5 w-3.5 text-[#D97706]" />
                Fast-Forward Timer (2h → 30s)
              </span>
              <span className="rounded-md bg-white px-1.5 py-0.5 text-[10px] font-bold shadow-2xs">
                {demoSettings.demo_speed_mode ? "ON" : "OFF"}
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                void triggerGhostExpiryCountdown();
                setIsOpen(false);
              }}
              className="flex w-full items-center gap-2 rounded-xl bg-[#FDF2F4] px-3 py-2.5 text-xs font-semibold text-[#BE1E36] transition hover:bg-[#BE1E36] hover:text-white"
            >
              <TimerOff className="h-3.5 w-3.5 shrink-0" />
              <span>Expire Idle Pro in 5s</span>
            </button>
          </div>

          {/* 2. Switch View (/customer, /partner, /admin) */}
          <div className="mt-3 space-y-1 border-t border-[#E4E4E7] pt-2.5">
            <div className="px-1 text-[10px] font-semibold text-[#52525B]">
              Switch View
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              <Link
                href="/customer"
                onClick={() => setIsOpen(false)}
                className={`flex items-center gap-1.5 rounded-xl px-2.5 py-2 text-xs font-semibold transition ${
                  pathname?.startsWith("/customer")
                    ? "bg-[#09090B] text-white"
                    : "bg-[#F3F4F6] text-[#09090B] hover:bg-[#E5E7EB]"
                }`}
              >
                <Smartphone className="h-3.5 w-3.5 shrink-0" />
                /customer
              </Link>
              <Link
                href="/partner"
                onClick={() => setIsOpen(false)}
                className={`flex items-center gap-1.5 rounded-xl px-2.5 py-2 text-xs font-semibold transition ${
                  pathname?.startsWith("/partner")
                    ? "bg-[#09090B] text-white"
                    : "bg-[#F3F4F6] text-[#09090B] hover:bg-[#E5E7EB]"
                }`}
              >
                <Wrench className="h-3.5 w-3.5 shrink-0" />
                /partner
              </Link>
              <Link
                href="/admin"
                onClick={() => setIsOpen(false)}
                className="flex items-center gap-1.5 rounded-xl bg-[#F3F4F6] px-2.5 py-2 text-xs font-semibold text-[#09090B] transition hover:bg-[#E5E7EB]"
              >
                <LayoutDashboard className="h-3.5 w-3.5 shrink-0" />
                /admin
              </Link>
              <Link
                href="/"
                onClick={() => setIsOpen(false)}
                className="flex items-center gap-1.5 rounded-xl bg-[#F3F4F6] px-2.5 py-2 text-xs font-semibold text-[#52525B] transition hover:bg-[#E5E7EB] hover:text-[#09090B]"
              >
                <Home className="h-3.5 w-3.5 shrink-0" />
                Home
              </Link>
            </div>
          </div>

          {/* 3. Reset Entire Demo */}
          <div className="mt-3 border-t border-[#E4E4E7] pt-2.5">
            <button
              type="button"
              onClick={() => {
                void resetDemoData();
                setIsOpen(false);
              }}
              className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#09090B] px-3 py-2.5 text-xs font-semibold text-white transition hover:bg-[#27272A]"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Reset Entire Demo (₹500 &amp; Clean Slate)</span>
            </button>
            <p className="mt-1.5 text-center text-[10px] text-[#52525B]">
              Toggle anytime with Shift + D
            </p>
          </div>
        </div>
      )}

      {/* Tiny discrete bottom-right ⚡ icon button */}
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        title="Stealth Demo Controls (Shift + D)"
        aria-label="Open Stealth Demo Controls"
        className={`flex h-7 w-7 items-center justify-center rounded-full border shadow-sm backdrop-blur-md transition ${
          isDarkSurface
            ? "border-white/15 bg-neutral-900/75 text-neutral-400 hover:border-white/30 hover:text-white"
            : "border-neutral-300/80 bg-neutral-100/80 text-neutral-500 hover:bg-white hover:text-neutral-900"
        }`}
      >
        <Zap
          className={`h-3.5 w-3.5 ${
            demoSettings.demo_speed_mode
              ? "fill-amber-400 text-amber-500"
              : ""
          }`}
        />
      </button>
    </div>
  );
}
