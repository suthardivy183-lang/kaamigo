"use client";
import {useServiceRules} from "@/lib/store";

import React, { useState } from "react";
import {
  ArrowDownLeft,
  ArrowUpRight,
  CheckCircle2,
  PlusCircle,
  ShieldCheck,
  Wallet,
  X,
} from "lucide-react";
import { formatINR } from "@/lib/format";
import type { Technician, WalletTransaction } from "@/types/kaamigo";

interface PartnerWalletDrawerProps {
  isOpen: boolean;
  technician: Technician;
  transactions: WalletTransaction[];
  onClose: () => void;
  onAddUpiRecharge: (amount: number) => Promise<void>;
}

export function PartnerWalletDrawer({
  isOpen,
  technician,
  transactions,
  onClose,
  onAddUpiRecharge,
}: PartnerWalletDrawerProps) {
  const rules=useServiceRules();
  const [isRecharging, setIsRecharging] = useState(false);
  const [justRecharged, setJustRecharged] = useState(false);

  if (!isOpen) return null;

  const handleRecharge = async () => {
    setIsRecharging(true);
    await onAddUpiRecharge(300);
    setIsRecharging(false);
    setJustRecharged(true);
    window.setTimeout(() => setJustRecharged(false), 2400);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Partner Prepaid Wallet Ledger"
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 p-0 backdrop-blur-xs sm:items-center sm:p-4"
    >
      <div className="animate-slide-up-fade flex max-h-[88vh] w-full max-w-md flex-col overflow-hidden rounded-t-3xl border border-[#374151] bg-[#111827] text-white shadow-2xl sm:rounded-3xl">
        {/* Drawer Header */}
        <div className="flex items-center justify-between border-b border-[#374151] bg-[#1F2937] px-4 py-3.5">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#059669]/20 text-[#34D399] ring-1 ring-[#059669]/40">
              <Wallet className="h-4 w-4" />
            </span>
            <div>
              <h2 className="font-heading text-sm font-extrabold text-white">
                Prepaid Partner Wallet Ledger
              </h2>
              <p className="text-[11px] text-slate-400">
                Flat ₹{rules.partnerFee} per Start-OTP • 0% cut on labor &amp; parts
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close wallet ledger"
            className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#111827] text-slate-400 hover:bg-slate-800 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Balance Hero + Simulated "+ Add ₹300 via UPI" CTA */}
        <div className="border-b border-[#374151] bg-[#111827] p-4">
          <div className="rounded-2xl border border-[#059669]/40 bg-gradient-to-br from-[#059669]/20 via-[#1F2937] to-[#1F2937] p-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <span className="text-[11px] font-bold tracking-wider text-emerald-300 uppercase">
                  Available Prepaid Balance
                </span>
                <div className="mt-1 font-heading text-3xl font-black text-white tabular-nums-strict">
                  {formatINR(technician.wallet_balance)}
                </div>
                <p className="mt-1 text-xs text-slate-300">
                  Covers{" "}
                  <strong className="text-[#34D399]">
                    {Math.max(0, Math.floor(technician.wallet_balance / rules.partnerFee))}{" "}
                    verified jobs
                  </strong>{" "}
                  at ₹{rules.partnerFee}/job
                </p>
              </div>

              <span className="inline-flex items-center gap-1 rounded-full bg-[#059669]/25 px-2.5 py-1 text-[10px] font-extrabold text-[#34D399]">
                <ShieldCheck className="h-3.5 w-3.5" />
                0% Commission
              </span>
            </div>

            <button
              type="button"
              disabled={isRecharging}
              onClick={() => void handleRecharge()}
              className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-[#059669] px-4 py-3 text-xs font-extrabold text-white shadow-md transition hover:bg-[#047857] active:scale-[0.99] disabled:opacity-60"
            >
              {justRecharged ? (
                <>
                  <CheckCircle2 className="h-4 w-4" />
                  ₹300 Added via UPI!
                </>
              ) : (
                <>
                  <PlusCircle className="h-4 w-4" />
                  + Add ₹300 via UPI
                </>
              )}
            </button>
          </div>
        </div>

        {/* Full Transaction History */}
        <div className="flex-1 space-y-2.5 overflow-y-auto p-4">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-extrabold tracking-wider text-slate-400 uppercase">
              Wallet Transactions ({transactions.length})
            </span>
            <span className="text-[10px] font-semibold text-slate-400">
              Live Synced
            </span>
          </div>

          {transactions.length === 0 ? (
            <div className="rounded-2xl border border-[#374151] bg-[#1F2937] p-5 text-center text-xs text-slate-400">
              No wallet transactions recorded yet.
            </div>
          ) : (
            transactions.map((tx) => {
              const isCredit = tx.amount > 0;
              return (
                <div
                  key={tx.id}
                  className="flex items-center justify-between gap-3 rounded-2xl border border-[#374151] bg-[#1F2937] p-3.5"
                >
                  <div className="flex items-start gap-2.5">
                    <span
                      className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${
                        isCredit
                          ? "bg-[#059669]/20 text-[#34D399]"
                          : "bg-[#BE1E36]/20 text-[#FF6B81]"
                      }`}
                    >
                      {isCredit ? (
                        <ArrowDownLeft className="h-4 w-4" />
                      ) : (
                        <ArrowUpRight className="h-4 w-4" />
                      )}
                    </span>

                    <div>
                      <p className="text-xs font-bold leading-snug text-white">
                        {tx.description}
                      </p>
                      <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-slate-400">
                        {tx.booking_id && (
                          <span className="rounded bg-[#111827] px-1.5 py-0.5 text-[10px] font-extrabold text-amber-300">
                            #{tx.booking_id}
                          </span>
                        )}
                        <span>
                          Balance after:{" "}
                          <strong className="text-slate-200">
                            {formatINR(tx.balance_after)}
                          </strong>
                        </span>
                      </div>
                    </div>
                  </div>

                  <div
                    className={`shrink-0 font-heading text-sm font-black tabular-nums-strict ${
                      isCredit ? "text-[#34D399]" : "text-[#FF6B81]"
                    }`}
                  >
                    {isCredit
                      ? `+${formatINR(tx.amount)}`
                      : `−${formatINR(Math.abs(tx.amount))}`}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
