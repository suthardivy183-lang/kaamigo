"use client";
import {useServiceRules} from "@/lib/store";

import React from "react";
import {
  AlertTriangle,
  Clock,
  Power,
  Radio,
  RefreshCw,
  Wallet,
} from "lucide-react";
import { formatINR, formatLiveCountdownClock } from "@/lib/format";
import { LiquidButton } from "@/components/ui/liquid-glass-button";
import type { Technician } from "@/types/kaamigo";


const REAL_RENEWAL_ALERT_MS = 15 * 60 * 1000;
const DEMO_RENEWAL_ALERT_MS = 10 * 1000;

interface PartnerDutySheetProps {
  technician: Technician;
  demoSpeedMode: boolean;
  nowMs: number;
  jobsCompletedToday: number;
  earningsToday: number;
  onGoOnlineOrRenew: () => void;
  onOpenWallet: () => void;
}

export function PartnerDutySheet({
  technician,
  demoSpeedMode,
  nowMs,
  jobsCompletedToday,
  earningsToday,
  onGoOnlineOrRenew,
  onOpenWallet,
}: PartnerDutySheetProps) {
  const rules=useServiceRules();
  const isAvailable = technician.status === "AVAILABLE";
  const isLowBalance = technician.wallet_balance < rules.partnerFee;
  const isOnCooldown = !isAvailable && technician.missed_pings >= 2;

  const remainingMs =
    isAvailable && technician.availability_expires_at
      ? Math.max(
          0,
          new Date(technician.availability_expires_at).getTime() - nowMs
        )
      : 0;

  const alertThresholdMs = demoSpeedMode
    ? DEMO_RENEWAL_ALERT_MS
    : REAL_RENEWAL_ALERT_MS;
  const isExpiringSoon =
    isAvailable && remainingMs > 0 && remainingMs <= alertThresholdMs;

  // STATE A: ONLINE (Waiting for nearby electrical jobs)
  if (isAvailable) {
    return (
      <div className="space-y-3.5">
        {/* Calm Pulsing Radar Row */}
        <div className="flex items-center justify-between gap-2.5">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#059669]/20 text-[#34D399]">
              <span className="animate-pulse-ring absolute inline-flex h-9 w-9 rounded-full bg-[#059669]/35" />
              <Radio className="relative h-4 w-4" />
            </span>
            <div className="min-w-0">
              <p className="truncate text-sm font-bold text-white">
                Looking for nearby jobs…
              </p>
              <div className="mt-0.5 flex items-center gap-1.5 text-xs text-slate-400">
                <Clock
                  className={`h-3 w-3 shrink-0 ${
                    isExpiringSoon ? "text-amber-400" : "text-[#34D399]"
                  }`}
                />
                <span
                  className={`font-mono font-semibold tabular-nums-strict ${
                    isExpiringSoon ? "text-amber-300" : "text-[#34D399]"
                  }`}
                >
                  {formatLiveCountdownClock(
                    technician.availability_expires_at,
                    nowMs
                  )}{" "}
                  left
                </span>
              </div>
            </div>
          </div>

          {/* Clean +2h Renew Button */}
          <button
            type="button"
            onClick={onGoOnlineOrRenew}
            className={`inline-flex h-9 shrink-0 items-center gap-1.5 rounded-xl px-3 text-xs font-extrabold transition active:scale-[0.98] ${
              isExpiringSoon
                ? "bg-[#D97706] text-white hover:bg-[#B45309]"
                : "border border-white/15 bg-white/[0.08] text-white hover:border-[#34D399] hover:text-[#34D399]"
            }`}
          >
            <RefreshCw className="h-3.5 w-3.5" />
            +2h Renew
          </button>
        </div>

        {/* Amber Expiring Soon Alert */}
        {isExpiringSoon && (
          <div className="animate-slide-up-fade flex items-center gap-2 rounded-xl border border-amber-500/40 bg-amber-500/15 px-3 py-2 text-xs font-semibold text-amber-200">
            <AlertTriangle className="h-4 w-4 shrink-0 text-amber-400" />
            <span>Expiring soon — tap +2h Renew</span>
          </div>
        )}

        {/* Today's Mini Earnings Strip */}
        <div className="grid grid-cols-3 gap-2 rounded-2xl border border-white/12 bg-white/[0.06] p-3">
          <div className="text-center">
            <div className="text-[10px] font-medium text-slate-400">
              Jobs Today
            </div>
            <div className="mt-0.5 font-heading text-base font-black text-white tabular-nums-strict">
              {jobsCompletedToday}
            </div>
          </div>
          <div className="border-x border-white/10 text-center">
            <div className="text-[10px] font-medium text-slate-400">
              Earned Today
            </div>
            <div className="mt-0.5 font-heading text-base font-black text-white tabular-nums-strict">
              {formatINR(earningsToday)}
            </div>
          </div>
          <div className="text-center">
            <div className="text-[10px] font-medium text-slate-400">
              Earnings Kept
            </div>
            <div className="mt-0.5 font-heading text-base font-black text-[#34D399]">
              100%
            </div>
          </div>
        </div>
      </div>
    );
  }

  // STATE B: OFFLINE / EXPIRED
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h2 className="font-heading text-base font-extrabold text-white">
            {technician.status === "EXPIRED"
              ? "2-Hour Window Expired"
              : isOnCooldown
              ? "Paused After 2 Missed Pings"
              : "You are Offline"}
          </h2>
          <p className="mt-0.5 text-xs text-slate-400">
            {technician.status === "EXPIRED"
              ? "Go online for a fresh 2-hour window."
              : "Go online to accept jobs in Adajan."}
          </p>
        </div>
      </div>

      {isLowBalance ? (
        <div className="rounded-2xl border border-amber-500/40 bg-amber-500/15 p-3.5">
          <p className="text-xs font-bold text-amber-200">
            Wallet below ₹{rules.partnerFee} ({formatINR(technician.wallet_balance)})
          </p>
          <p className="mt-0.5 text-[11px] text-amber-100/80">
            Keep at least ₹{rules.partnerFee} in wallet to accept jobs.
          </p>
          <button
            type="button"
            onClick={onOpenWallet}
            className="mt-3 flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#D97706] font-heading text-sm font-black text-white hover:bg-[#B45309]"
          >
            <Wallet className="h-4 w-4" />
            Add ₹300 via UPI
          </button>
        </div>
      ) : (
        <div className="dark space-y-2">
          <LiquidButton
            size="xl"
            onClick={onGoOnlineOrRenew}
            className="h-13 w-full bg-[#059669]/30 font-heading text-sm font-black tracking-wide text-white"
          >
            <Power className="h-4 w-4 text-[#34D399]" />
            <span>GO ONLINE (2 HOURS)</span>
          </LiquidButton>
          <p className="text-center text-[11px] font-medium text-slate-400">
            0% labor cut · ₹{rules.partnerFee} on Start PIN
          </p>
        </div>
      )}
    </div>
  );
}
