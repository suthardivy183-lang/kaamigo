"use client";

import React, { useEffect } from "react";
import Image from "next/image";
import { BadgeCheck, Store, X } from "lucide-react";

interface ReceiptZoomModalProps {
  isOpen: boolean;
  receiptUrl: string | null;
  shopName: string | null;
  billNo: string | null;
  onClose: () => void;
}

export function ReceiptZoomModal({
  isOpen,
  receiptUrl,
  shopName,
  billNo,
  onClose,
}: ReceiptZoomModalProps) {
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen || !receiptUrl) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Full-screen hardware shop receipt"
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F1115]/90 p-4 backdrop-blur-sm"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="animate-slide-up-fade flex max-h-[92vh] w-full max-w-md flex-col overflow-hidden rounded-3xl border border-white/15 bg-[#111827] text-white shadow-2xl"
      >
        {/* Top Modal Header */}
        <div className="flex items-center justify-between gap-2 border-b border-white/10 px-4 py-3">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-xs font-extrabold text-white">
              <Store className="h-4 w-4 shrink-0 text-[#FBBF24]" />
              <span className="truncate">
                {shopName || "Local Hardware Store"}
              </span>
            </div>
            <div className="mt-0.5 flex items-center gap-2 text-[11px] text-slate-300">
              <span>{billNo ? `Bill ${billNo}` : "Original Shop Bill"}</span>
              <span className="inline-flex items-center gap-1 rounded-full bg-[#059669]/25 px-2 py-0.5 text-[10px] font-extrabold text-[#34D399]">
                <BadgeCheck className="h-3 w-3" />
                Actual MRP
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close full-screen receipt"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-white/10 text-white hover:bg-white/20"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Full Zoomed Receipt Canvas */}
        <div className="flex-1 overflow-auto bg-slate-900 p-3">
          <div className="relative mx-auto aspect-[7/9] w-full overflow-hidden rounded-2xl bg-white shadow-xl">
            <Image
              src={receiptUrl}
              alt="Zoomed hardware shop receipt"
              fill
              unoptimized
              className="object-contain"
            />
          </div>
        </div>

        <div className="border-t border-white/10 bg-[#0F1115] px-4 py-2.5 text-center text-[11px] font-semibold text-slate-300">
          Original local shop bill attached directly by technician • 0% markup
        </div>
      </div>
    </div>
  );
}
