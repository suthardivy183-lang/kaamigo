"use client";

import React, { useCallback, useSyncExternalStore } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ChevronDown,
  ChevronUp,
  Home,
  LayoutDashboard,
  Radio,
  Smartphone,
  Wrench,
  Zap,
} from "lucide-react";
import { useKaamigoStore } from "@/lib/store";
import { usePartnerProfile } from "@/hooks/usePartnerProfile";
import { getStatusMeta } from "@/lib/format";
import { DiscreteDemoModePill } from "@/components/DiscreteDemoModePill";

const COLLAPSE_STORAGE_KEY = "kaamigo_switcher_collapsed";
const COLLAPSE_EVENT = "kaamigo_switcher_toggle";

function subscribeCollapsed(callback: () => void) {
  window.addEventListener(COLLAPSE_EVENT, callback);
  window.addEventListener("storage", callback);
  return () => {
    window.removeEventListener(COLLAPSE_EVENT, callback);
    window.removeEventListener("storage", callback);
  };
}

function getCollapsedSnapshot(): boolean {
  try {
    return window.localStorage.getItem(COLLAPSE_STORAGE_KEY) === "1";
  } catch {
    return false;
  }
}

function getCollapsedServerSnapshot(): boolean {
  return false;
}

export function DemoRoleSwitcher() {
  const pathname = usePathname();
  const { liveDemoPro, demoSettings, syncMode, isHydrated } = useKaamigoStore();
  const { selected } = usePartnerProfile();
  const collapsed = useSyncExternalStore(
    subscribeCollapsed,
    getCollapsedSnapshot,
    getCollapsedServerSnapshot
  );

  const toggleCollapsed = useCallback(() => {
    try {
      const next = !getCollapsedSnapshot();
      window.localStorage.setItem(COLLAPSE_STORAGE_KEY, next ? "1" : "0");
      window.dispatchEvent(new Event(COLLAPSE_EVENT));
    } catch {
      // Ignore storage write issue
    }
  }, []);

  const isStealthRoute =
    pathname === "/" ||
    (pathname?.startsWith("/customer") ?? false) ||
    (pathname?.startsWith("/partner") ?? false);

  // On /, /customer, and /partner, hide the dark developer bar so the consumer & partner apps stay 100% authentic,
  // exposing Expo controls solely via the tiny bottom-right ⚡ icon (or Shift + D).
  if (pathname === "/partner/join") return null;
  if (isStealthRoute) {
    return <DiscreteDemoModePill />;
  }

  const activeRoleLabel = pathname?.startsWith("/admin")
    ? "Command Center"
    : "Launcher";

  const partner = selected ?? liveDemoPro;
  const proStatus = getStatusMeta(partner.status);

  if (collapsed) {
    return (
      <div className="fixed top-2.5 right-3 z-50 flex items-center gap-1.5">
        <button
          type="button"
          onClick={toggleCollapsed}
          aria-label="Expand Demo Role Switcher"
          className="group flex items-center gap-2 rounded-full bg-[#0F1115]/95 px-3 py-1.5 text-xs font-semibold text-white shadow-lg ring-1 ring-white/15 backdrop-blur-md transition hover:bg-[#0F1115] hover:ring-[#BE1E36]"
        >
          <span className="inline-block h-2 w-2 rounded-full bg-[#BE1E36]" />
          <span className="font-heading tracking-tight">Kaamigo</span>
          <span className="text-white/40">/</span>
          <span className="text-white/85">{activeRoleLabel}</span>
          <ChevronDown className="h-3.5 w-3.5 text-white/70 transition group-hover:translate-y-0.5" />
        </button>
      </div>
    );
  }

  const navItems = [
    {
      href: "/customer",
      label: "Customer App",
      shortLabel: "Customer",
      icon: Smartphone,
      active: pathname?.startsWith("/customer") ?? false,
    },
    {
      href: "/partner",
      label: "Partner app",
      shortLabel: "Partner",
      icon: Wrench,
      active: pathname?.startsWith("/partner") ?? false,
      statusDot: proStatus.dotClass,
    },
    {
      href: "/admin",
      label: "Expo Command Center",
      shortLabel: "Admin",
      icon: LayoutDashboard,
      active: pathname?.startsWith("/admin") ?? false,
    },
  ];

  return (
    <header className="sticky top-0 z-50 border-b border-white/10 bg-[#0F1115] text-white shadow-sm">
      <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-1.5 px-2.5 py-2 sm:px-5">
        {/* Brand Launcher Link & Telemetry Pills */}
        <div className="flex items-center gap-2">
          <Link
            href="/"
            className={`flex items-center gap-1.5 rounded-lg px-1.5 py-1 text-xs font-bold transition sm:gap-2 sm:px-2 ${
              pathname === "/"
                ? "bg-white/12 text-white"
                : "text-white/85 hover:bg-white/10 hover:text-white"
            }`}
          >
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-[#BE1E36] font-heading text-[11px] font-black tracking-tighter text-white shadow-xs">
              K
            </span>
            <span className="font-heading text-xs font-extrabold tracking-tight sm:text-sm">
              KAAMIGO
            </span>
            <Home className="hidden h-3.5 w-3.5 text-white/60 min-[400px]:inline" />
          </Link>

          <div className="hidden items-center gap-1.5 md:flex">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/5 px-2.5 py-0.5 text-[11px] font-medium text-white/75">
              <Radio className="h-3 w-3 text-[#059669]" />
              {isHydrated && syncMode === "supabase"
                ? "Supabase Live"
                : "Multi-Tab Sync"}
            </span>

            {demoSettings.demo_speed_mode && (
              <span className="inline-flex items-center gap-1 rounded-full border border-[#D97706]/40 bg-[#D97706]/20 px-2.5 py-0.5 text-[11px] font-semibold text-[#FBBF24]">
                <Zap className="h-3 w-3" />
                30s Demo Speed
              </span>
            )}
          </div>
        </div>

        {/* 1-Tap Role Switcher Buttons + Collapse Trigger */}
        <div className="flex items-center gap-1 sm:gap-1.5">
          <nav
            aria-label="Demo Role Switcher"
            className="flex items-center gap-0.5 rounded-xl bg-white/[0.06] p-0.5 sm:gap-1 sm:p-1"
          >
            {navItems.map((item) => {
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`flex items-center gap-1 rounded-lg px-2 py-1.5 text-[11px] font-semibold transition sm:gap-1.5 sm:px-2.5 sm:text-xs ${
                    item.active
                      ? "bg-[#BE1E36] text-white shadow-xs"
                      : "text-white/75 hover:bg-white/10 hover:text-white"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5 shrink-0" />
                  <span className="hidden sm:inline">{item.label}</span>
                  <span className="sm:hidden">{item.shortLabel}</span>
                  {item.statusDot && (
                    <span
                      title={`${partner.name}: ${partner.status}`}
                      className={`h-2 w-2 shrink-0 rounded-full ring-1 ring-black/40 ${item.statusDot}`}
                    />
                  )}
                </Link>
              );
            })}
          </nav>

          <button
            type="button"
            onClick={toggleCollapsed}
            title="Collapse Demo Switcher Bar"
            aria-label="Collapse Demo Switcher Bar"
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-white/5 text-white/70 transition hover:bg-white/10 hover:text-white sm:h-8 sm:w-8"
          >
            <ChevronUp className="h-4 w-4" />
          </button>
        </div>
      </div>
    </header>
  );
}
