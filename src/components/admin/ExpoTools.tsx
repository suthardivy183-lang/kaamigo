"use client";

import React, { useCallback, useMemo, useState } from "react";
import Link from "next/link";
import {
  Activity,
  AlertTriangle,
  BadgeCheck,
  Briefcase,
  Clock,
  ExternalLink,
  IndianRupee,
  MapPin,
  Radio,
  RotateCcw,
  ShieldCheck,
  Star,
  TimerOff,
  Wallet,
  X,
  Zap,
} from "lucide-react";
import { ADAJAN_CENTER } from "@/data/seed";
import { useKaamigoClock, useKaamigoStore } from "@/lib/store";
import { useAvailabilityEngine } from "@/hooks/useAvailabilityEngine";
import {
  formatINR,
  formatLiveCountdownClock,
  getStatusMeta,
  getTradeAccent,
} from "@/lib/format";
import { JudgeQrCodeCard } from "@/components/admin/JudgeQrCodeCard";
import { AdminLiveFeeds } from "@/components/admin/AdminLiveFeeds";
import { PartnerApplications } from "@/components/admin/PartnerApplications";
import { StatCard } from "@/components/prestigeui/stat-card";

const HIGH_CANCEL_THRESHOLD = 3.0;

interface AdminToast {
  id: string;
  tone: "emerald" | "amber" | "crimson";
  message: string;
}

export default function ExpoTools() {
  const {
    technicians,
    bookings,
    walletTransactions,
    demoSettings,
    syncMode,
    isHydrated,
    setDemoSpeedMode,
    checkInTechnician,
    triggerGhostExpiryCountdown,
    resetDemoData,
  } = useKaamigoStore();
  const nowMs = useKaamigoClock();

  const { expiryToasts, dismissToast } = useAvailabilityEngine();
  const [adminToast, setAdminToast] = useState<AdminToast | null>(null);
  const [isResetting, setIsResetting] = useState(false);

  const showToast = useCallback(
    (tone: AdminToast["tone"], message: string) => {
      const id = `adm-${Date.now()}`;
      setAdminToast({ id, tone, message });
      window.setTimeout(() => {
        setAdminToast((prev) => (prev?.id === id ? null : prev));
      }, 4800);
    },
    []
  );

  // Live Business Unit-Economics Calculations
  const metrics = useMemo(() => {
    const activeFreePros = technicians.filter(
      (t) => t.status === "AVAILABLE" && t.distance_km <= 3.0
    ).length;
    const busyPros = technicians.filter((t) => t.status === "BUSY").length;
    const ghostBlockedPros = technicians.filter(
      (t) => t.status === "EXPIRED"
    ).length;

    // Confirmed jobs = bookings where Start-OTP verified (wallet_deducted) or completed/in-progress/billed
    const confirmedBookings = bookings.filter(
      (b) =>
        b.wallet_deducted ||
        b.status === "IN_PROGRESS" ||
        b.status === "BILLED" ||
        b.status === "COMPLETED"
    );
    const pendingBookings = bookings.filter(
      (b) => b.status === "REQUESTED" || b.status === "ACCEPTED"
    ).length;

    const confirmedCount = confirmedBookings.length;
    const proWalletFees = confirmedBookings.reduce(
      (sum, b) => sum + (b.platform_fee_tech || 30),
      0
    );
    const customerFees = confirmedBookings.reduce(
      (sum, b) => sum + (b.platform_fee_customer || 20),
      0
    );
    const liveKaamigoRevenue = proWalletFees + customerFees; // ₹50 × confirmed jobs

    const laborKeptByPros = bookings
      .filter((b) => b.status === "BILLED" || b.status === "COMPLETED")
      .reduce((sum, b) => sum + b.labor_amount, 0);

    const partsPassThrough = bookings
      .filter((b) => b.status === "BILLED" || b.status === "COMPLETED")
      .reduce((sum, b) => sum + b.parts_amount, 0);

    return {
      activeFreePros,
      busyPros,
      ghostBlockedPros,
      confirmedCount,
      pendingBookings,
      proWalletFees,
      customerFees,
      liveKaamigoRevenue,
      laborKeptByPros,
      partsPassThrough,
    };
  }, [bookings, technicians]);

  // Smart Ranking Order: AVAILABLE -> BUSY -> EXPIRED/OFFLINE; low cancellation rate prioritized ahead of high cancellation rate (>= 3%)
  const rankedTechnicians = useMemo(() => {
    const statusWeight = (status: string) =>
      status === "AVAILABLE"
        ? 0
        : status === "BUSY"
        ? 1
        : status === "EXPIRED"
        ? 2
        : 3;

    return [...technicians].sort((a, b) => {
      const sDiff = statusWeight(a.status) - statusWeight(b.status);
      if (sDiff !== 0) return sDiff;

      const aDeprioritized = a.cancellation_rate >= HIGH_CANCEL_THRESHOLD ? 1 : 0;
      const bDeprioritized = b.cancellation_rate >= HIGH_CANCEL_THRESHOLD ? 1 : 0;
      if (aDeprioritized !== bDeprioritized) {
        return aDeprioritized - bDeprioritized;
      }

      return a.distance_km - b.distance_km;
    });
  }, [technicians]);

  const handleToggleSpeed = async (enabled: boolean) => {
    await setDemoSpeedMode(enabled);
    showToast(
      enabled ? "amber" : "emerald",
      enabled
        ? "Demo Speed ON (30s Fast-Forward) — synced to Customer & Partner screens."
        : "Standard 2-Hour Timers restored across all connected screens."
    );
  };

  const handleTriggerGhostExpiry = async (techId?: string) => {
    const target = await triggerGhostExpiryCountdown(techId);
    if (target) {
      showToast(
        "crimson",
        `${target.name}'s timer forced to 00:05 — watch Ghost-Availability auto-off trigger in 5 seconds!`
      );
    }
  };

  const handleResetDemo = async () => {
    if (!window.confirm("Clear all demo bookings, support cases, and wallet history? This cannot be undone.")) return;
    setIsResetting(true);
    await resetDemoData();
    setIsResetting(false);
    showToast(
      "emerald",
      "Entire Expo Demo Reset! All 7 Adajan pros restored, Ramesh's wallet back to ₹500, and test jobs cleared."
    );
  };

  if (!isHydrated) {
    return (
      <div className="flex-1 bg-[#F8FAFC] bg-expo-grid px-4 py-6 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-[1440px] animate-pulse space-y-6">
          <div className="h-32 rounded-2xl border border-[#E5E7EB] bg-white" />
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[1, 2, 3, 4].map((n) => (
              <div
                key={n}
                className="h-28 rounded-2xl border border-[#E5E7EB] bg-white"
              />
            ))}
          </div>
          <div className="grid gap-6 xl:grid-cols-12">
            <div className="h-96 rounded-2xl border border-[#E5E7EB] bg-white xl:col-span-8" />
            <div className="h-96 rounded-2xl border border-[#E5E7EB] bg-white xl:col-span-4" />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 bg-[#F8FAFC] bg-expo-grid px-4 py-5 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-[1440px] space-y-5">
        {/* Live Toast Stack (Admin actions + Ghost-Availability Auto-Off Alerts) */}
        {(adminToast || expiryToasts.length > 0) && (
          <div className="sticky top-14 z-30 space-y-2">
            {adminToast && (
              <div
                role="status"
                aria-live="polite"
                className={`animate-slide-up-fade flex items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-xs font-bold shadow-lg ${
                  adminToast.tone === "emerald"
                    ? "border-[#059669] bg-[#064E3B] text-white"
                    : adminToast.tone === "amber"
                    ? "border-[#D97706] bg-[#78350F] text-white"
                    : "border-[#BE1E36] bg-[#0F1115] text-white"
                }`}
              >
                <span className="flex items-center gap-2">
                  <Zap className="h-4 w-4 shrink-0 text-[#34D399]" />
                  {adminToast.message}
                </span>
                <button
                  type="button"
                  onClick={() => setAdminToast(null)}
                  aria-label="Dismiss alert"
                  className="rounded-lg p-1 text-white/70 hover:bg-white/10 hover:text-white"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            )}

            {expiryToasts.map((toast) => (
              <div
                key={toast.id}
                role="status"
                className="animate-slide-up-fade flex items-center justify-between gap-3 rounded-2xl border border-[#BE1E36] bg-[#0F1115] px-4 py-3 text-xs font-bold text-white shadow-lg"
              >
                <span className="flex items-center gap-2">
                  <TimerOff className="h-4 w-4 shrink-0 text-[#FF6B81]" />
                  {toast.message}
                </span>
                <button
                  type="button"
                  onClick={() => dismissToast(toast.id)}
                  aria-label="Dismiss expiry toast"
                  className="rounded-lg p-1 text-white/70 hover:bg-white/10 hover:text-white"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}

        {/* 1. Command Center Header & One-Click Expo Demo Controls Bar */}
        <section className="rounded-2xl border border-[#E5E7EB] bg-white p-5 shadow-xs">
          <div className="flex flex-col justify-between gap-4 xl:flex-row xl:items-center">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#0F1115] px-3 py-1 text-[11px] font-black tracking-wide text-white uppercase">
                  <Activity className="h-3.5 w-3.5 text-[#BE1E36]" />
                  Tech Expo Command Center
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-[#059669]/30 bg-[#ECFDF5] px-2.5 py-1 text-[11px] font-bold text-[#059669]">
                  <Radio className="h-3.5 w-3.5" />
                  {syncMode === "supabase"
                    ? "Supabase Multi-Device Realtime"
                    : "LocalStorage + BroadcastChannel Sync"}
                </span>
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#6B7280]">
                  <MapPin className="h-3.5 w-3.5 text-[#BE1E36]" />
                  {ADAJAN_CENTER.fullLabel} · 1–3 km Zone
                </span>
              </div>

              <h1 className="mt-2 font-heading text-2xl font-black text-[#0F1115] sm:text-3xl">
                Live Booth Mission Control &amp; Unit Economics
              </h1>
            </div>

            {/* One-Click Expo Demo Controls Bar */}
            <div className="flex flex-wrap items-center gap-2.5">
              {/* Control 1: Demo Speed Switch (2h Real vs 30s Fast-Forward) */}
              <div className="inline-flex items-center rounded-xl border border-[#E5E7EB] bg-[#F8FAFC] p-1">
                <button
                  type="button"
                  onClick={() => void handleToggleSpeed(false)}
                  className={`rounded-lg px-3 py-2 text-xs font-extrabold transition ${
                    !demoSettings.demo_speed_mode
                      ? "bg-[#0F1115] text-white shadow-xs"
                      : "text-[#6B7280] hover:text-[#0F1115]"
                  }`}
                >
                  2h Real
                </button>
                <button
                  type="button"
                  onClick={() => void handleToggleSpeed(true)}
                  className={`inline-flex items-center gap-1 rounded-lg px-3 py-2 text-xs font-extrabold transition ${
                    demoSettings.demo_speed_mode
                      ? "bg-[#D97706] text-white shadow-xs"
                      : "text-[#6B7280] hover:text-[#D97706]"
                  }`}
                >
                  <Zap className="h-3.5 w-3.5" />
                  30s Fast-Forward
                </button>
              </div>

              {/* Control 2: Trigger Ghost Expiry Now (00:05 countdown) */}
              <button
                type="button"
                onClick={() => void handleTriggerGhostExpiry()}
                className="inline-flex items-center gap-2 rounded-xl border border-[#BE1E36]/35 bg-[#FDF2F4] px-3.5 py-2.5 text-xs font-extrabold text-[#BE1E36] transition hover:bg-[#BE1E36] hover:text-white active:scale-[0.98]"
              >
                <TimerOff className="h-4 w-4" />
                Trigger Ghost Expiry Now (00:05)
              </button>

              {/* Control 3: Reset Entire Demo */}
              <button
                type="button"
                disabled={isResetting}
                onClick={() => void handleResetDemo()}
                className="inline-flex items-center gap-2 rounded-xl bg-[#0F1115] px-4 py-2.5 text-xs font-extrabold text-white shadow-xs transition hover:bg-[#BE1E36] active:scale-[0.98] disabled:opacity-60"
              >
                <RotateCcw
                  className={`h-4 w-4 ${isResetting ? "animate-spin" : ""}`}
                />
                Reset Entire Demo
              </button>
            </div>
          </div>
        </section>

        <PartnerApplications />

        {/* 2. Live Business Unit-Economics Strip (Prestige UI Odometer + Scrubbable Sparkline StatCards) */}
        <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            label="Active Free Pros (1–3 km)"
            period={`${metrics.ghostBlockedPros} ghost-blocked`}
            tone="forest"
            chart="bar"
            icon={ShieldCheck}
            locale="en-IN"
            data={[
              { label: "9 AM", value: 3 },
              { label: "11 AM", value: 4 },
              { label: "1 PM", value: 5 },
              { label: "3 PM", value: 4 },
              { label: "5 PM", value: 5 },
              { label: "Live", value: metrics.activeFreePros },
            ]}
            className="rounded-2xl"
          />

          <StatCard
            label="Confirmed Jobs Today"
            period={
              metrics.pendingBookings > 0
                ? `${metrics.pendingBookings} awaiting PIN`
                : "Start-OTP verified"
            }
            tone="cobalt"
            chart="line"
            icon={Briefcase}
            locale="en-IN"
            data={[
              { label: "9 AM", value: 0 },
              { label: "11 AM", value: 1 },
              { label: "1 PM", value: 1 },
              { label: "3 PM", value: 2 },
              { label: "5 PM", value: Math.max(2, metrics.confirmedCount) },
              { label: "Live", value: metrics.confirmedCount },
            ]}
            className="rounded-2xl"
          />

          <StatCard
            label="Illustrative fees · demo"
            period={`₹${metrics.proWalletFees} Pro + ₹${metrics.customerFees} Cust`}
            tone="wine"
            chart="line"
            icon={IndianRupee}
            locale="en-IN"
            format={{
              style: "currency",
              currency: "INR",
              maximumFractionDigits: 0,
            }}
            data={[
              { label: "9 AM", value: 0 },
              { label: "11 AM", value: 50 },
              { label: "1 PM", value: 50 },
              { label: "3 PM", value: 100 },
              { label: "5 PM", value: Math.max(100, metrics.liveKaamigoRevenue) },
              { label: "Live", value: metrics.liveKaamigoRevenue },
            ]}
            className="rounded-2xl"
          />

          <StatCard
            label="Labor Kept by Pros (100%)"
            period={`0% cut · MRP ₹${metrics.partsPassThrough}`}
            tone="ember"
            chart="bar"
            icon={Wallet}
            locale="en-IN"
            format={{
              style: "currency",
              currency: "INR",
              maximumFractionDigits: 0,
            }}
            data={[
              { label: "9 AM", value: 0 },
              { label: "11 AM", value: 200 },
              { label: "1 PM", value: 350 },
              { label: "3 PM", value: 550 },
              { label: "5 PM", value: Math.max(550, metrics.laborKeptByPros) },
              { label: "Live", value: metrics.laborKeptByPros },
            ]}
            className="rounded-2xl"
          />
        </section>

        {/* 3. Widescreen Live Split Monitor */}
        <div className="grid gap-6 xl:grid-cols-12">
          {/* LEFT RAIL (8 cols): Live Technician Status & Ranking Table */}
          <section className="flex flex-col overflow-hidden rounded-2xl border border-[#E5E7EB] bg-white shadow-xs xl:col-span-8">
            <div className="flex flex-col justify-between gap-2 border-b border-[#E5E7EB] px-5 py-4 sm:flex-row sm:items-center">
              <div>
                <h2 className="font-heading text-base font-extrabold text-[#0F1115]">
                  Live Technician Status &amp; Trust Ranking ({technicians.length})
                </h2>
                <p className="text-xs text-[#6B7280]">
                  Ranked by live 2h availability, distance &amp; reliability —
                  pros with post-accept cancellation ≥ {HIGH_CANCEL_THRESHOLD}%
                  are auto-deprioritized.
                </p>
              </div>

              <div className="flex items-center gap-2 text-xs">
                <Link
                  href="/customer"
                  className="inline-flex items-center gap-1 rounded-lg border border-[#E5E7EB] bg-[#F8FAFC] px-2.5 py-1.5 font-bold text-[#374151] hover:border-[#BE1E36] hover:text-[#BE1E36]"
                >
                  Customer
                  <ExternalLink className="h-3 w-3" />
                </Link>
                <Link
                  href="/partner"
                  className="inline-flex items-center gap-1 rounded-lg bg-[#111827] px-2.5 py-1.5 font-bold text-white hover:bg-[#1F2937]"
                >
                  Partner app
                  <ExternalLink className="h-3 w-3" />
                </Link>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[780px] border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-[#E5E7EB] bg-[#F8FAFC] text-[10px] font-extrabold tracking-wider text-[#6B7280] uppercase">
                    <th className="px-4 py-3">Rank</th>
                    <th className="px-4 py-3">Technician &amp; Trade</th>
                    <th className="px-4 py-3">Live Timer</th>
                    <th className="px-4 py-3">Wallet</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Cancel Rate</th>
                    <th className="px-4 py-3 text-right">Controls</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5E7EB]">
                  {rankedTechnicians.map((tech, idx) => {
                    const statusMeta = getStatusMeta(tech.status);
                    const tradeAccent = getTradeAccent(tech.trade);
                    const isDeprioritized =
                      tech.cancellation_rate >= HIGH_CANCEL_THRESHOLD;
                    const remainingMs =
                      tech.status === "AVAILABLE" &&
                      tech.availability_expires_at
                        ? new Date(tech.availability_expires_at).getTime() -
                          nowMs
                        : 0;
                    const isCriticalCountdown =
                      tech.status === "AVAILABLE" &&
                      remainingMs > 0 &&
                      remainingMs <= 10000;

                    return (
                      <tr
                        key={tech.id}
                        className={`transition hover:bg-[#F8FAFC] ${
                          tech.is_demo_live_pro
                            ? "bg-[#FDF2F4]/35"
                            : isCriticalCountdown
                            ? "bg-[#FFFBEB]/70"
                            : ""
                        }`}
                      >
                        <td className="px-4 py-3.5">
                          <span
                            className={`inline-flex h-6 w-6 items-center justify-center rounded-lg font-heading text-xs font-black ${
                              idx === 0 && tech.status === "AVAILABLE"
                                ? "bg-[#059669] text-white"
                                : "bg-[#F8FAFC] text-[#374151] ring-1 ring-[#E5E7EB]"
                            }`}
                          >
                            {idx + 1}
                          </span>
                        </td>

                        <td className="px-4 py-3.5">
                          <div className="flex items-center gap-2.5">
                            <div
                              className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl font-heading text-xs font-black text-white ${
                                tech.is_demo_live_pro
                                  ? "bg-[#BE1E36]"
                                  : "bg-[#0F1115]"
                              }`}
                            >
                              {tech.avatar_initials}
                            </div>
                            <div>
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="font-heading text-xs font-extrabold text-[#0F1115]">
                                  {tech.name}
                                </span>
                                {tech.verified && (
                                  <BadgeCheck className="h-3.5 w-3.5 text-[#059669]" />
                                )}
                                {tech.is_demo_live_pro && (
                                  <span className="rounded bg-[#BE1E36] px-1.5 py-0.5 text-[9px] font-extrabold text-white">
                                    LIVE PRO
                                  </span>
                                )}
                              </div>
                              <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] text-[#6B7280]">
                                <span
                                  className={`rounded border px-1.5 py-0.2 text-[10px] font-bold ${tradeAccent.badgeLight}`}
                                >
                                  {tech.trade}
                                </span>
                                <span>{tech.distance_km} km</span>
                                <span className="inline-flex items-center gap-0.5 font-bold text-[#0F1115]">
                                  <Star className="h-3 w-3 fill-[#D97706] text-[#D97706]" />
                                  {tech.rating ? tech.rating.toFixed(1) : "New"}
                                </span>
                              </div>
                            </div>
                          </div>
                        </td>

                        <td className="px-4 py-3.5">
                          <div
                            className={`inline-flex items-center gap-1 font-heading text-xs font-extrabold tabular-nums-strict ${
                              isCriticalCountdown
                                ? "animate-pulse text-[#BE1E36]"
                                : tech.status === "AVAILABLE"
                                ? "text-[#059669]"
                                : "text-[#6B7280]"
                            }`}
                          >
                            <Clock className="h-3.5 w-3.5 shrink-0" />
                            {tech.status === "AVAILABLE"
                              ? formatLiveCountdownClock(
                                  tech.availability_expires_at,
                                  nowMs
                                )
                              : tech.status === "EXPIRED"
                              ? "00:00"
                              : tech.status === "BUSY"
                              ? "Paused"
                              : "Offline"}
                          </div>
                        </td>

                        <td className="px-4 py-3.5 font-heading text-xs font-extrabold text-[#0F1115] tabular-nums-strict">
                          {formatINR(tech.wallet_balance)}
                        </td>

                        <td className="px-4 py-3.5">
                          <span
                            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[10px] font-extrabold ${statusMeta.lightBadgeClass}`}
                          >
                            <span
                              className={`h-1.5 w-1.5 rounded-full ${statusMeta.dotClass}`}
                            />
                            {statusMeta.label}
                          </span>
                        </td>

                        <td className="px-4 py-3.5">
                          <div className="flex flex-col items-start gap-0.5">
                            <span
                              className={`font-heading text-xs font-extrabold tabular-nums-strict ${
                                isDeprioritized
                                  ? "text-[#BE1E36]"
                                  : "text-[#059669]"
                              }`}
                            >
                              {tech.cancellation_rate.toFixed(1)}%
                            </span>
                            {isDeprioritized ? (
                              <span className="inline-flex items-center gap-0.5 rounded bg-[#FFFBEB] px-1.5 py-0.5 text-[9px] font-extrabold text-[#B45309] ring-1 ring-[#D97706]/30">
                                <AlertTriangle className="h-2.5 w-2.5" />
                                Deprioritized
                              </span>
                            ) : (
                              <span className="text-[10px] font-semibold text-[#6B7280]">
                                Priority OK
                              </span>
                            )}
                          </div>
                        </td>

                        <td className="px-4 py-3.5 text-right">
                          {tech.application ? <a href="#applications" className="text-xs font-bold text-crimson">Manage partner</a> : <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => void checkInTechnician(tech.id)}
                              className="rounded-lg bg-[#ECFDF5] px-2 py-1 text-[11px] font-bold text-[#059669] ring-1 ring-[#059669]/25 transition hover:bg-[#059669] hover:text-white"
                            >
                              {demoSettings.demo_speed_mode ? "+30s" : "+2h"}
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                void handleTriggerGhostExpiry(tech.id)
                              }
                              title="Force 5-second countdown to auto-expiry"
                              className="rounded-lg bg-[#FDF2F4] px-2 py-1 text-[11px] font-bold text-[#BE1E36] ring-1 ring-[#BE1E36]/25 transition hover:bg-[#BE1E36] hover:text-white"
                            >
                              5s Exp
                            </button>
                          </div>}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>

          {/* RIGHT RAIL (4 cols): Judge Quick-Join QR Code + Live Wallet & Invoice Feeds */}
          <div className="space-y-5 xl:col-span-4">
            <JudgeQrCodeCard
              onCopied={(url) =>
                showToast("emerald", `Live Judge link copied: ${url}`)
              }
            />

            <AdminLiveFeeds
              technicians={technicians}
              bookings={bookings}
              walletTransactions={walletTransactions}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
