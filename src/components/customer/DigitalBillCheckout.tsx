"use client";

import React, { useState } from "react";
import {
  ArrowUpRight,
  Banknote,
  Receipt,
  ShieldCheck,
  Smartphone,
} from "lucide-react";
import { formatINR } from "@/lib/format";
import { ReceiptZoomModal } from "@/components/customer/ReceiptZoomModal";
import { AsyncButton } from "@/components/prestigeui/async-button";
import type { Booking, Technician } from "@/types/kaamigo";

interface DigitalBillCheckoutProps {
  booking: Booking;
  technician: Technician | undefined;
  onPay: (bookingId: string, method: "UPI" | "CASH") => Promise<void>;
}

export function DigitalBillCheckout({
  booking,
  technician,
  onPay,
}: DigitalBillCheckoutProps) {
  const [isReceiptZoomOpen, setIsReceiptZoomOpen] = useState(false);
  const [payingMethod, setPayingMethod] = useState<"UPI" | "CASH" | null>(null);

  const firstName = (technician?.name ?? "Technician").split(" ")[0];
  const platformFee = booking.platform_fee_customer || 20;
  const totalPayable =
    booking.labor_amount + booking.parts_amount + platformFee;
  const hasReceipt =
    booking.parts_amount > 0 || Boolean(booking.receipt_photo_url);

  const handlePayClick = async (method: "UPI" | "CASH") => {
    setPayingMethod(method);
    await onPay(booking.id, method);
    setPayingMethod(null);
  };

  return (
    <div className="animate-slide-up-fade space-y-4">
      {/* Receipt Header */}
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="text-xs font-medium text-[#52525B]">
            Job complete · #{booking.id}
          </p>
          <h1 className="mt-0.5 font-heading text-xl font-extrabold tracking-tight text-[#09090B]">
            Your Digital Receipt
          </h1>
        </div>
        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-[#059669]">
          <ShieldCheck className="h-3.5 w-3.5" />
          15-day warranty
        </span>
      </div>

      {/* Crisp White Itemized Receipt (Swiggy / Uber Receipt Style) */}
      <section className="rounded-2xl border border-[#E4E4E7] bg-white p-4 shadow-2xs">
        <div className="space-y-3 text-xs">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[#09090B]">
              Technician Labor{" "}
              <span className="text-[#52525B]">
                (100% goes to {firstName})
              </span>
            </span>
            <span className="font-semibold text-[#09090B] tabular-nums-strict">
              {formatINR(booking.labor_amount)}
            </span>
          </div>

          <div className="flex items-center justify-between gap-2">
            <span className="text-[#09090B]">
              Spare Parts{" "}
              <span className="text-[#52525B]">(Actual Shop Receipt)</span>
            </span>
            <span className="font-semibold text-[#09090B] tabular-nums-strict">
              {formatINR(booking.parts_amount)}
            </span>
          </div>

          <div className="flex items-center justify-between gap-2">
            <span className="text-[#09090B]">Kaamigo Platform Fee</span>
            <span className="font-semibold text-[#09090B] tabular-nums-strict">
              {formatINR(platformFee)}
            </span>
          </div>
        </div>

        {/* Dashed Receipt Divider */}
        <div className="my-3.5 border-t border-dashed border-neutral-300" />

        <div className="flex items-baseline justify-between">
          <span className="font-heading text-sm font-bold text-[#09090B]">
            Total Payable
          </span>
          <span className="font-heading text-xl font-extrabold text-[#09090B] tabular-nums-strict">
            {formatINR(totalPayable)}
          </span>
        </div>

        {/* Compact Clickable Shop Receipt Proof Row */}
        {hasReceipt && (
          <button
            type="button"
            disabled={!booking.receipt_photo_url}
            onClick={() => setIsReceiptZoomOpen(true)}
            className="mt-3.5 flex w-full items-center justify-between gap-2 rounded-xl border border-[#E4E4E7] bg-[#F9FAFB] px-3 py-2.5 text-left text-xs transition hover:border-[#09090B] disabled:cursor-default"
          >
            <span className="flex min-w-0 items-center gap-2">
              <Receipt className="h-4 w-4 shrink-0 text-[#059669]" />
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

      {/* Clean Payment Buttons (Prestige UI AsyncButton) */}
      <section className="space-y-2">
        <AsyncButton
          type="button"
          disabled={payingMethod !== null}
          action={() => handlePayClick("UPI")}
          loadingDelay={0}
          className="h-12 w-full rounded-2xl bg-[#121011] px-4 text-sm font-semibold text-white hover:bg-[#27272A]"
        >
          <span className="inline-flex items-center gap-2">
            <Smartphone className="h-4 w-4" />
            <span>Pay {formatINR(totalPayable)} via UPI</span>
          </span>
        </AsyncButton>

        <button
          type="button"
          disabled={payingMethod !== null}
          onClick={() => void handlePayClick("CASH")}
          className="flex h-11 w-full items-center justify-center gap-2 rounded-xl border border-[#E4E4E7] bg-white px-4 text-xs font-semibold text-[#09090B] transition hover:bg-[#F3F4F6] active:scale-[0.99] disabled:opacity-50"
        >
          <Banknote className="h-4 w-4 text-[#52525B]" />
          <span>
            {payingMethod === "CASH"
              ? "Recording payment…"
              : "Paid Cash / Direct UPI"}
          </span>
        </button>

        <p className="text-center text-[11px] text-[#52525B]">
          Both options mark your receipt paid &amp; activate your 15-day
          warranty.
        </p>
      </section>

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
