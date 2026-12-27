"use client";

import { useKaamigoClock, useKaamigoStore } from "@/lib/store";
import {toast} from "sonner";
import React, { useState } from "react";
import {
  ArrowUpRight,
  BadgeCheck,
  CheckCircle2,
  Receipt,
  ShieldCheck,
  Star,
  Wrench,
  X,
} from "lucide-react";
import { formatINR, formatWarrantyExpiryDate } from "@/lib/format";
import { ReceiptZoomModal } from "@/components/customer/ReceiptZoomModal";
import { MembershipCard } from "@/components/prestigeui/membership-card";
import { AsyncButton } from "@/components/prestigeui/async-button";
import { LiquidButton } from "@/components/ui/liquid-glass-button";
import type { Booking, Technician } from "@/types/kaamigo";

const PRAISE_CHIPS = [
  "On Time",
  "Carried Right Tools",
  "Honest Parts Bill",
  "Clean Work",
] as const;

interface WarrantyAndRatingViewProps {
  booking: Booking;
  technician: Technician | undefined;
  onSubmitRating: (
    bookingId: string,
    rating: number,
    review: string
  ) => Promise<void>;
  onStartNewBooking: () => void;
}

export function WarrantyAndRatingView({
  booking,
  technician,
  onSubmitRating,
  onStartNewBooking,
}: WarrantyAndRatingViewProps) {
  const [selectedStars, setSelectedStars] = useState<number>(
    booking.customer_rating ?? 5
  );
  const [hoveredStars, setHoveredStars] = useState<number | null>(null);
  const [selectedChips, setSelectedChips] = useState<string[]>([
    "On Time",
    "Honest Parts Bill",
  ]);
  const {sendSignal}=useKaamigoStore();
  const now=useKaamigoClock();
  const [sending,setSending]=useState(false);
  const requested=booking.activity?.some(e=>e.kind==="REWORK");
  const valid=Date.parse(booking.warranty_expires_at ?? "") > now;
  async function claim(){
    if(!booking.technician_id || sending) return;
    setSending(true);
    try {await sendSignal(booking.id,booking.technician_id,"REWORK"); setIsReworkModalOpen(true);}
    catch(error){toast.error(error instanceof Error?error.message:"Unable to request rework.");}
    finally{setSending(false);}
  }
  const [isReworkModalOpen, setIsReworkModalOpen] = useState(false);
  const [isReceiptZoomOpen, setIsReceiptZoomOpen] = useState(false);

  const proName = technician?.name ?? "Ramesh Patel";
  const firstName = proName.split(" ")[0];
  const expiryFormatted = formatWarrantyExpiryDate(booking.warranty_expires_at);
  const platformFee = booking.platform_fee_customer || 20;
  const totalPaid = booking.labor_amount + booking.parts_amount + platformFee;
  const alreadyRated = booking.customer_rating !== null;
  const hasReceipt =
    booking.parts_amount > 0 || Boolean(booking.receipt_photo_url);

  const toggleChip = (chip: string) => {
    setSelectedChips((prev) =>
      prev.includes(chip) ? prev.filter((c) => c !== chip) : [...prev, chip]
    );
  };

  const handleSaveRating = async () => {
    await onSubmitRating(
      booking.id,
      selectedStars,
      selectedChips.join(" · ")
    );
  };

  return (
    <div className="animate-slide-up-fade space-y-4">
      {/* 1. Prestige UI 3D Brushed-Metal Holographic 15-Day Warranty Shield Card */}
      <section className="space-y-2.5">
        <MembershipCard
          tone="graphite"
          tier="15-Day Free Rework"
          number={`#${booking.id}`}
          name={`${proName} · Verified`}
          since={expiryFormatted}
          brand={
            <span className="inline-flex items-center gap-1.5 font-heading font-extrabold">
              <ShieldCheck className="h-4 w-4 text-[#34D399]" />
              <span>Kaamigo Warranty</span>
            </span>
          }
          className="w-full"
        />

        <div className="flex items-center justify-between rounded-2xl border border-black/[0.08] bg-white/85 px-3.5 py-2.5 text-xs">
          <span className="inline-flex items-center gap-1.5 font-semibold text-[#121011]">
            <BadgeCheck className="h-4 w-4 text-[#059669]" />
            <span>Valid until {expiryFormatted}</span>
          </span>
          <button
            type="button"
            disabled={sending || requested || !valid || !booking.technician_id}
            onClick={() => void claim()}
            className="inline-flex items-center gap-1 font-bold text-[#059669] hover:underline"
          >
            <Wrench className="h-3.5 w-3.5" />
            {requested?"Rework requested":!valid?"Expired":sending?"Sending…":"Claim Rework"}
          </button>
        </div>
      </section>

      {/* 2. Clean Paid Digital Receipt Summary */}
      <section className="rounded-2xl border border-[#E4E4E7] bg-white p-4">
        <div className="flex items-center justify-between text-xs">
          <span className="font-semibold text-[#09090B]">
            Receipt #{booking.id}
          </span>
          <span className="inline-flex items-center gap-1 font-semibold text-[#059669]">
            <CheckCircle2 className="h-3.5 w-3.5" />
            Paid ·{" "}
            {booking.payment_method === "CASH" ? "Cash / Direct UPI" : "UPI"}
          </span>
        </div>

        <div className="mt-3 space-y-2 text-xs">
          <div className="flex justify-between">
            <span className="text-[#52525B]">
              Technician Labor (100% goes to {firstName})
            </span>
            <span className="font-semibold text-[#09090B] tabular-nums-strict">
              {formatINR(booking.labor_amount)}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-[#52525B]">
              Spare Parts (Actual Shop Receipt)
            </span>
            <span className="font-semibold text-[#09090B] tabular-nums-strict">
              {formatINR(booking.parts_amount)}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-[#52525B]">Kaamigo Platform Fee</span>
            <span className="font-semibold text-[#09090B] tabular-nums-strict">
              {formatINR(platformFee)}
            </span>
          </div>
        </div>

        <div className="my-3 border-t border-dashed border-neutral-300" />

        <div className="flex items-baseline justify-between">
          <span className="font-heading text-sm font-bold text-[#09090B]">
            Total Paid
          </span>
          <span className="font-heading text-lg font-extrabold text-[#09090B] tabular-nums-strict">
            {formatINR(totalPaid)}
          </span>
        </div>

        {hasReceipt && (
          <button
            type="button"
            disabled={!booking.receipt_photo_url}
            onClick={() => setIsReceiptZoomOpen(true)}
            className="mt-3 flex w-full items-center justify-between gap-2 rounded-xl border border-[#E4E4E7] bg-[#F9FAFB] px-3 py-2 text-left text-xs transition hover:border-[#09090B] disabled:cursor-default"
          >
            <span className="flex min-w-0 items-center gap-2">
              <Receipt className="h-3.5 w-3.5 shrink-0 text-[#059669]" />
              <span className="truncate font-medium text-[#09090B]">
                {booking.hardware_shop_name || "Patel Electricals"} · Bill{" "}
                {booking.hardware_bill_no || "#4102"}
              </span>
            </span>

            {booking.receipt_photo_url && (
              <span className="inline-flex shrink-0 items-center gap-0.5 font-semibold text-[#09090B]">
                View Receipt
                <ArrowUpRight className="h-3.5 w-3.5" />
              </span>
            )}
          </button>
        )}
      </section>

      {/* 3. Minimalist 5-Star Rating Bar */}
      <section className="rounded-2xl border border-[#E4E4E7] bg-white p-4">
        <div className="flex items-center justify-between">
          <h2 className="text-xs font-semibold text-[#09090B]">
            Rate {proName}
          </h2>
          {alreadyRated && (
            <span className="text-[11px] font-semibold text-[#059669]">
              Thanks for rating!
            </span>
          )}
        </div>

        {alreadyRated ? (
          <div className="mt-2 flex items-center justify-between rounded-xl bg-[#F3F4F6] px-3 py-2">
            <div className="flex items-center gap-1">
              {[1, 2, 3, 4, 5].map((starVal) => (
                <Star
                  key={starVal}
                  className={`h-4 w-4 ${
                    starVal <= (booking.customer_rating ?? 5)
                      ? "fill-[#09090B] text-[#09090B]"
                      : "text-neutral-300"
                  }`}
                />
              ))}
            </div>
            {booking.customer_review && (
              <span className="truncate pl-2 text-[11px] font-medium text-[#52525B]">
                {booking.customer_review}
              </span>
            )}
          </div>
        ) : (
          <div className="mt-2.5 space-y-2.5">
            <div className="flex items-center justify-center gap-1.5">
              {[1, 2, 3, 4, 5].map((starVal) => {
                const filled = starVal <= (hoveredStars ?? selectedStars);
                return (
                  <button
                    key={starVal}
                    type="button"
                    aria-label={`Rate ${starVal} stars`}
                    onMouseEnter={() => setHoveredStars(starVal)}
                    onMouseLeave={() => setHoveredStars(null)}
                    onClick={() => setSelectedStars(starVal)}
                    className="p-0.5 transition hover:scale-110"
                  >
                    <Star
                      className={`h-7 w-7 ${
                        filled
                          ? "fill-[#09090B] text-[#09090B]"
                          : "text-neutral-300"
                      }`}
                    />
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap justify-center gap-1.5">
              {PRAISE_CHIPS.map((chip) => {
                const active = selectedChips.includes(chip);
                return (
                  <button
                    key={chip}
                    type="button"
                    onClick={() => toggleChip(chip)}
                    className={`rounded-full px-2.5 py-1 text-[11px] font-medium transition ${
                      active
                        ? "bg-[#09090B] text-white"
                        : "bg-[#F3F4F6] text-[#52525B] hover:text-[#09090B]"
                    }`}
                  >
                    {chip}
                  </button>
                );
              })}
            </div>

            <AsyncButton
              type="button"
              action={handleSaveRating}
              loadingDelay={0}
              className="h-10 w-full rounded-xl bg-[#F2EFEA] text-xs font-semibold text-[#121011] hover:bg-[#E5E0D8]"
            >
              Submit {selectedStars}-Star Rating
            </AsyncButton>
          </div>
        )}
      </section>

      {/* 4. Book Another Repair CTA (21st.dev Liquid Glass Button) */}
      <LiquidButton
        size="xl"
        onClick={onStartNewBooking}
        className="h-12 w-full bg-white/75 font-heading text-sm font-bold text-[#121011]"
      >
        Book Another Repair
      </LiquidButton>

      {/* Friendly Free Rework Modal */}
      {isReworkModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Free rework claim"
          onClick={() => setIsReworkModalOpen(false)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#09090B]/60 p-4 backdrop-blur-xs"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="animate-slide-up-fade w-full max-w-sm rounded-3xl bg-white p-5 shadow-2xl"
          >
            <div className="flex items-start justify-between">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-[#059669]">
                <ShieldCheck className="h-5 w-5" />
              </span>
              <button
                type="button"
                onClick={() => setIsReworkModalOpen(false)}
                aria-label="Close"
                className="flex h-8 w-8 items-center justify-center rounded-full bg-[#F3F4F6] text-[#52525B]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <h3 className="mt-3 font-heading text-base font-bold text-[#09090B]">
              Free rework request logged
            </h3>
            <p className="mt-1.5 text-xs leading-relaxed text-[#52525B]">
              Your 15-day warranty for{" "}
              <strong className="text-[#09090B]">#{booking.id}</strong> (valid
              until {expiryFormatted}) is active. Your request is in{" "}
              <strong className="text-[#09090B]">{proName}’s</strong> inbox. A visit has yet to be confirmed.
            </p>
            <button
              type="button"
              onClick={() => setIsReworkModalOpen(false)}
              className="mt-4 h-11 w-full rounded-xl bg-[#09090B] text-xs font-semibold text-white hover:bg-[#27272A]"
            >
              Done
            </button>
          </div>
        </div>
      )}

      <ReceiptZoomModal
        isOpen={isReceiptZoomOpen}
        receiptUrl={booking.receipt_photo_url}
        shopName={booking.hardware_shop_name}
        billNo={booking.hardware_bill_no}
        onClose={() => setIsReceiptZoomOpen(false)}
      />
    </div>
  );
}
