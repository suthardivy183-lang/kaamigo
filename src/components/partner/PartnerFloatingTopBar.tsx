"use client";
import {useServiceRules} from "@/lib/store";

import React from "react";
import { Star, Wallet } from "lucide-react";
import { PartnerAvatar } from "./PartnerAvatar";
import { formatINR } from "@/lib/format";
import type { Technician } from "@/types/kaamigo";

function formatCompactDutyTimer(
  expiresAtIso: string | null,
  nowMs: number
): string {
  if (!expiresAtIso) return "00:00";
  const diffMs = new Date(expiresAtIso).getTime() - nowMs;
  if (diffMs <= 0) return "00:00";

  const totalSec = Math.ceil(diffMs / 1000);
  if (totalSec < 60) {
    return `00:${String(totalSec).padStart(2, "0")}`;
  }
  const totalMin = Math.ceil(diffMs / 60000);
  const hours = Math.floor(totalMin / 60);
  const mins = totalMin % 60;
  return hours > 0 ? `${hours}h ${String(mins).padStart(2, "0")}m` : `${mins}m`;
}

interface PartnerFloatingTopBarProps {
  technician: Technician;
  nowMs: number;
  walletPulse: boolean;
  onToggleOnline: () => void;
  onOpenWallet: () => void;
}

export function PartnerFloatingTopBar({
  technician,
  nowMs,
  walletPulse,
  onToggleOnline,
  onOpenWallet,
}: PartnerFloatingTopBarProps) {
  const rules=useServiceRules();
  const isAvailable = technician.status === "AVAILABLE";
  const isBusy = technician.status === "BUSY";
  const isLowBalance = technician.wallet_balance < rules.partnerFee;
  const compactTimer = formatCompactDutyTimer(
    technician.availability_expires_at,
    nowMs
  );

  return (
    <div className="pointer-events-none absolute inset-x-3 top-[max(0.75rem,env(safe-area-inset-top))] z-30 flex items-center justify-between gap-1.5 sm:top-3">
      {/* Left: Frosted Glass Pill — Avatar + Ramesh Patel (★ 4.9) */}
      <div className="apple-glass-dark pointer-events-auto flex min-w-0 items-center gap-1.5 rounded-full py-1 pr-2.5 pl-1">
        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#BE1E36] font-heading text-[10px] font-black text-white">
          <PartnerAvatar pro={technician} />
        </span>
        <div className="min-w-0 leading-tight">
          <div className="truncate text-[11px] font-bold text-white">
            <span className="hidden min-[395px]:inline">{technician.name}</span>
            <span className="min-[395px]:hidden">
              {technician.name.split(" ")[0]}
            </span>
          </div>
          <div className="flex items-center gap-0.5 text-[10px] font-semibold text-amber-300">
            <Star className="h-2.5 w-2.5 fill-amber-400 text-amber-400" />
            <span>{technician.rating ? technician.rating.toFixed(1) : "New"}</span>
          </div>
        </div>
      </div>

      {/* Center: Sleek Rapido Captain Online / Offline Duty Toggle Pill */}
      <button
        type="button"
        disabled={isBusy}
        onClick={onToggleOnline}
        className={`pointer-events-auto flex h-9 shrink-0 items-center gap-1.5 rounded-full px-3 text-[11px] font-extrabold tracking-tight shadow-lg backdrop-blur-xl transition active:scale-[0.97] ${
          isBusy
            ? "cursor-default border border-amber-300/45 bg-[#D97706]/90 text-white"
            : isAvailable
            ? "border border-emerald-300/45 bg-[#059669]/90 text-white shadow-[0_0_24px_rgba(16,185,129,0.48)] hover:bg-[#047857]"
            : "apple-glass-dark text-slate-200 hover:text-white"
        }`}
      >
        <span
          className={`h-2 w-2 rounded-full ${
            isBusy
              ? "bg-white"
              : isAvailable
              ? "animate-pulse bg-emerald-200"
              : "bg-slate-400"
          }`}
        />
        <span className="tabular-nums-strict">
          {isBusy
            ? "ON JOB"
            : isAvailable
            ? `ONLINE · ${compactTimer}`
            : "OFFLINE"}
        </span>
      </button>

      {/* Right: Tappable Wallet Pill (₹500) */}
      <button
        type="button"
        onClick={onOpenWallet}
        aria-label="Open partner wallet ledger"
        className={`pointer-events-auto flex h-9 shrink-0 items-center gap-1.5 rounded-full border px-2.5 text-xs font-extrabold shadow-lg backdrop-blur-xl transition active:scale-[0.97] ${
          walletPulse
            ? "scale-105 border-[#34D399] bg-[#059669]/95 text-white ring-4 ring-emerald-400/35"
            : isLowBalance
            ? "border-amber-400/60 bg-amber-950/85 text-amber-200"
            : "apple-glass-dark text-white hover:border-emerald-400/50"
        }`}
      >
        <Wallet
          className={`h-3.5 w-3.5 shrink-0 ${
            isLowBalance ? "text-amber-400" : "text-[#34D399]"
          }`}
        />
        <span className="font-heading tabular-nums-strict">
          {formatINR(technician.wallet_balance)}
        </span>
      </button>
    </div>
  );
}
