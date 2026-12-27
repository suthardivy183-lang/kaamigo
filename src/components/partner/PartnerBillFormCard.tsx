"use client";

import React, { useRef, useState } from "react";
import Image from "next/image";
import {
  Camera,
  CheckCircle2,
  ImagePlus,
  Receipt,
  RefreshCw,
  X,
} from "lucide-react";
import { formatINR } from "@/lib/format";
import { fileToCompressedDataUrl } from "@/lib/image-utils";
import type { DigitalBillPayload } from "@/lib/store";
import type { Booking } from "@/types/kaamigo";

export const SAMPLE_HARDWARE_RECEIPT_URL =
  "/samples/sample-hardware-receipt.svg";

interface PartnerBillFormCardProps {
  booking: Booking;
  onSendBill: (bookingId: string, bill: DigitalBillPayload) => Promise<void>;
}

export function PartnerBillFormCard({
  booking,
  onSendBill,
}: PartnerBillFormCardProps) {
  const [laborInput, setLaborInput] = useState("200");
  const [hasSpareParts, setHasSpareParts] = useState(true);
  const [partsInput, setPartsInput] = useState("800");
  const [shopName, setShopName] = useState("Patel Electricals, Adajan");
  const [billNo, setBillNo] = useState("#4102");
  const [receiptUrl, setReceiptUrl] = useState<string | null>(null);
  const [isSending, setIsSending] = useState(false);

  const cameraInputRef = useRef<HTMLInputElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const laborAmount = Math.max(0, Number(laborInput) || 0);
  const partsAmount = hasSpareParts ? Math.max(0, Number(partsInput) || 0) : 0;
  const platformFeeCustomer = booking.platform_fee_customer || 20;
  const customerTotal = laborAmount + partsAmount + platformFeeCustomer;

  const handleReceiptFile = async (
    event: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = event.target.files?.[0];
    if (file) {
      const dataUrl = await fileToCompressedDataUrl(file);
      setReceiptUrl(dataUrl);
    }
    event.target.value = "";
  };

  const handleUseSampleReceipt = () => {
    setHasSpareParts(true);
    setReceiptUrl(SAMPLE_HARDWARE_RECEIPT_URL);
    if (!partsInput || Number(partsInput) === 0) setPartsInput("800");
    if (!shopName.trim()) setShopName("Patel Electricals, Adajan");
    if (!billNo.trim()) setBillNo("#4102");
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSending(true);
    await onSendBill(booking.id, {
      labor_amount: laborAmount,
      parts_amount: partsAmount,
      receipt_photo_url: hasSpareParts ? receiptUrl : null,
      hardware_shop_name: hasSpareParts ? shopName.trim() || null : null,
      hardware_bill_no: hasSpareParts ? billNo.trim() || null : null,
    });
    setIsSending(false);
  };

  // Waiting State once status === "BILLED"
  if (booking.status === "BILLED") {
    const billedTotal =
      booking.labor_amount +
      booking.parts_amount +
      (booking.platform_fee_customer || 20);

    return (
      <section className="animate-slide-up-fade space-y-3">
        <div className="flex items-center justify-between">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-500/20 px-3 py-1 text-xs font-bold text-amber-300">
            <RefreshCw className="h-3.5 w-3.5 animate-spin" />
            Bill sent · Waiting for payment
          </span>
          <span className="font-mono text-xs text-slate-400">#{booking.id}</span>
        </div>

        <div className="rounded-2xl border border-white/10 bg-[#1F2937] p-3.5 text-xs space-y-2">
          <div className="flex justify-between text-slate-300">
            <span>Your Labor (100% kept)</span>
            <span className="font-heading font-extrabold text-[#34D399]">
              {formatINR(booking.labor_amount)}
            </span>
          </div>
          {booking.parts_amount > 0 && (
            <div className="flex justify-between text-slate-300">
              <span>Parts ({booking.hardware_shop_name ?? "Shop Bill"})</span>
              <span className="font-heading font-extrabold text-white">
                {formatINR(booking.parts_amount)}
              </span>
            </div>
          )}
          <div className="flex justify-between border-t border-white/10 pt-2 font-heading text-sm font-black text-white">
            <span>Customer Total (+ ₹{platformFeeCustomer} fee)</span>
            <span>{formatINR(billedTotal)}</span>
          </div>
        </div>

        <p className="text-center text-xs text-slate-400">
          Customer can pay via UPI or Cash — you&apos;ll automatically return
          ONLINE once settled.
        </p>
      </section>
    );
  }

  return (
    <form
      onSubmit={(e) => void handleSubmit(e)}
      className="animate-slide-up-fade space-y-3.5"
    >
      <input
        ref={cameraInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        onChange={(e) => void handleReceiptFile(e)}
        className="hidden"
      />
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        onChange={(e) => void handleReceiptFile(e)}
        className="hidden"
      />

      {/* Compact Header */}
      <div className="flex items-center justify-between">
        <div>
          <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#34D399]">
            <span className="h-2 w-2 rounded-full bg-[#34D399]" />
            Work in progress · #{booking.id}
          </span>
          <h2 className="font-heading text-base font-extrabold text-white">
            Finish &amp; Send Digital Bill
          </h2>
        </div>
        <span className="rounded-full bg-[#059669]/20 px-2.5 py-1 text-[10px] font-extrabold text-[#34D399]">
          0% Labor Cut
        </span>
      </div>

      {/* Big Numeric Inputs: Labor Fee & Optional Spare Parts */}
      <div className="grid grid-cols-2 gap-2.5">
        <div className="rounded-2xl border border-white/10 bg-[#1F2937] p-3">
          <label
            htmlFor="partner-labor-fee"
            className="block text-[11px] font-bold text-slate-300"
          >
            Labor Fee (₹)
          </label>
          <div className="relative mt-1.5">
            <span className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 font-heading text-base font-black text-[#34D399]">
              ₹
            </span>
            <input
              id="partner-labor-fee"
              type="number"
              inputMode="numeric"
              min={0}
              step={10}
              value={laborInput}
              onChange={(e) => setLaborInput(e.target.value)}
              className="h-11 w-full rounded-xl border border-white/10 bg-[#111827] pr-2.5 pl-7 font-heading text-lg font-black text-white tabular-nums-strict focus:border-[#34D399] focus:outline-none"
            />
          </div>
        </div>

        <div className="rounded-2xl border border-white/10 bg-[#1F2937] p-3">
          <div className="flex items-center justify-between">
            <label
              htmlFor="partner-parts-cost"
              className="text-[11px] font-bold text-slate-300"
            >
              Spare Parts (₹)
            </label>
            <button
              type="button"
              onClick={() => setHasSpareParts((v) => !v)}
              className="text-[10px] font-bold text-amber-300 hover:underline"
            >
              {hasSpareParts ? "None" : "+ Add"}
            </button>
          </div>
          {hasSpareParts ? (
            <div className="relative mt-1.5">
              <span className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 font-heading text-base font-black text-amber-300">
                ₹
              </span>
              <input
                id="partner-parts-cost"
                type="number"
                inputMode="numeric"
                min={0}
                step={10}
                value={partsInput}
                onChange={(e) => setPartsInput(e.target.value)}
                className="h-11 w-full rounded-xl border border-white/10 bg-[#111827] pr-2.5 pl-7 font-heading text-lg font-black text-white tabular-nums-strict focus:border-amber-400 focus:outline-none"
              />
            </div>
          ) : (
            <div className="mt-1.5 flex h-11 items-center rounded-xl bg-[#111827]/60 px-3 text-xs font-semibold text-slate-400">
              ₹0 (No parts)
            </div>
          )}
        </div>
      </div>

      {/* Hardware Shop Info + 1-Tap Camera / Sample Receipt Upload */}
      {hasSpareParts && (
        <div className="space-y-2.5 rounded-2xl border border-white/10 bg-[#1F2937] p-3">
          <div className="grid grid-cols-5 gap-2">
            <input
              type="text"
              aria-label="Hardware shop name"
              value={shopName}
              onChange={(e) => setShopName(e.target.value)}
              placeholder="Shop name"
              className="col-span-3 h-10 rounded-lg border border-white/10 bg-[#111827] px-2.5 text-base font-semibold text-white placeholder:text-slate-500 focus:border-amber-400 focus:outline-none sm:h-9 sm:text-xs"
            />
            <input
              type="text"
              aria-label="Shop bill number"
              value={billNo}
              onChange={(e) => setBillNo(e.target.value)}
              placeholder="#4102"
              className="col-span-2 h-10 rounded-lg border border-white/10 bg-[#111827] px-2.5 text-base font-semibold text-white placeholder:text-slate-500 focus:border-amber-400 focus:outline-none sm:h-9 sm:text-xs"
            />
          </div>

          {receiptUrl ? (
            <div className="flex items-center justify-between gap-2.5 rounded-xl bg-[#111827] p-2">
              <div className="flex min-w-0 items-center gap-2.5">
                <div className="relative h-11 w-9 shrink-0 overflow-hidden rounded-lg bg-white">
                  <Image
                    src={receiptUrl}
                    alt="Shop receipt"
                    fill
                    unoptimized
                    className="object-cover"
                  />
                </div>
                <div className="min-w-0 text-xs">
                  <div className="flex items-center gap-1 font-bold text-[#34D399]">
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                    Receipt attached
                  </div>
                  <p className="truncate text-[11px] text-slate-400">
                    {shopName} · {billNo}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setReceiptUrl(null)}
                aria-label="Remove receipt"
                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-white/10 text-slate-300 hover:text-white"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => cameraInputRef.current?.click()}
                className="flex h-9 flex-1 items-center justify-center gap-1 rounded-xl border border-white/15 bg-[#111827] text-xs font-semibold text-white hover:border-white/35"
              >
                <Camera className="h-3.5 w-3.5 text-amber-300" />
                Snap
              </button>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="flex h-9 flex-1 items-center justify-center gap-1 rounded-xl border border-white/15 bg-[#111827] text-xs font-semibold text-slate-200 hover:border-white/35"
              >
                <ImagePlus className="h-3.5 w-3.5" />
                Upload
              </button>
              <button
                type="button"
                onClick={handleUseSampleReceipt}
                className="flex h-9 flex-[1.5] items-center justify-center gap-1 rounded-xl bg-amber-500/20 px-2 text-xs font-bold text-amber-300 ring-1 ring-amber-400/40 hover:bg-amber-500 hover:text-white"
              >
                <Receipt className="h-3.5 w-3.5 shrink-0" />
                Sample Receipt
              </button>
            </div>
          )}
        </div>
      )}

      {/* Big Green Send Digital Bill CTA */}
      <button
        type="submit"
        disabled={isSending}
        className="flex h-13 w-full items-center justify-center gap-2 rounded-2xl bg-[#059669] px-4 font-heading text-sm font-black text-white shadow-[0_8px_24px_rgba(5,150,105,0.4)] transition hover:bg-[#047857] active:scale-[0.98] disabled:opacity-60"
      >
        <span>
          {isSending
            ? "Sending Bill…"
            : `Send Digital Bill · ${formatINR(customerTotal)}`}
        </span>
      </button>
    </form>
  );
}
