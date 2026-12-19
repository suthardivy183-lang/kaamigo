"use client";

import React from "react";
import { CheckCircle2, PartyPopper, ShieldCheck, Star, X } from "lucide-react";
import { formatINR } from "@/lib/format";
import type { Booking } from "@/types/kaamigo";

interface PartnerJobCompleteCardProps {
  booking: Booking;
  onDismiss: () => void;
}

export function PartnerJobCompleteCard({
  booking,
  onDismiss,
}: PartnerJobCompleteCardProps) {
  const totalEarned = booking.labor_amount + booking.parts_amount;
  const techFee = booking.platform_fee_tech || 30;

  return (
    <section
      role="status"
      aria-live="polite"
      className="animate-slide-up-fade rounded-2xl border-2 border-[#34D399] bg-gradient-to-br from-[#059669]/25 via-[#1F2937] to-[#1F2937] p-4 shadow-[0_0_28px_rgba(5,150,105,0.25)]"
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#059669] text-white shadow-md">
            <PartyPopper className="h-5 w-5" />
          </span>
          <div>
            <div className="text-[10px] font-extrabold tracking-wider text-[#34D399] uppercase">
              Job Complete Summary • #{booking.id}
            </div>
            <h2 className="font-heading text-base font-black text-white">
              Paid via{" "}
              {booking.payment_method === "CASH"
                ? "Cash / Personal UPI"
                : "UPI"}
            </h2>
          </div>
        </div>

        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss completion summary"
          className="rounded-lg p-1 text-slate-400 hover:bg-white/10 hover:text-white"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Key Earnings Metrics: Earned: ₹1,000 · Platform Fee Paid: ₹30 · Net Labor Kept: 100% */}
      <div className="mt-3.5 grid grid-cols-3 gap-2">
        <div className="rounded-xl border border-[#059669]/35 bg-[#111827] p-2.5 text-center">
          <div className="text-[10px] font-bold text-slate-400">Earned</div>
          <div className="mt-0.5 font-heading text-base font-black text-[#34D399] tabular-nums-strict">
            {formatINR(totalEarned)}
          </div>
        </div>

        <div className="rounded-xl border border-white/10 bg-[#111827] p-2.5 text-center">
          <div className="text-[10px] font-bold text-slate-400">
            Platform Fee
          </div>
          <div className="mt-0.5 font-heading text-base font-black text-amber-300 tabular-nums-strict">
            {formatINR(techFee)}
          </div>
        </div>

        <div className="rounded-xl border border-[#059669]/35 bg-[#111827] p-2.5 text-center">
          <div className="text-[10px] font-bold text-slate-400">
            Net Labor Kept
          </div>
          <div className="mt-0.5 font-heading text-base font-black text-white">
            100%
          </div>
        </div>
      </div>

      {/* Live Customer Rating Received */}
      {booking.customer_rating && (
        <div className="mt-3 rounded-xl border border-amber-400/30 bg-[#111827] px-3 py-2.5">
          <div className="flex items-center justify-between text-xs">
            <span className="font-bold text-slate-200">
              {booking.customer_name} rated you:
            </span>
            <span className="inline-flex items-center gap-0.5 font-heading font-black text-amber-300">
              {Array.from({ length: booking.customer_rating }).map((_, i) => (
                <Star
                  key={i}
                  className="h-3.5 w-3.5 fill-amber-400 text-amber-400"
                />
              ))}
            </span>
          </div>
          {booking.customer_review && (
            <p className="mt-1 text-[11px] font-medium text-emerald-200/90">
              {booking.customer_review}
            </p>
          )}
        </div>
      )}

      <div className="mt-3 flex items-center justify-between gap-2 text-[11px] font-semibold text-emerald-100">
        <span className="inline-flex items-center gap-1">
          <CheckCircle2 className="h-3.5 w-3.5 text-[#34D399]" />
          Auto-returned to AVAILABLE for next Adajan ping
        </span>
        <span className="inline-flex items-center gap-1 text-[#34D399]">
          <ShieldCheck className="h-3.5 w-3.5" />
          15d Shield
        </span>
      </div>
    </section>
  );
}
