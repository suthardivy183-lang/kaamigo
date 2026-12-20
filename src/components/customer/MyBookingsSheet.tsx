"use client";

import React from "react";
import Image from "next/image";
import { AnimatePresence, motion } from "motion/react";
import {
  CalendarClock,
  CheckCircle2,
  ChevronRight,
  Receipt,
  ShieldCheck,
  Star,
  X,
} from "lucide-react";
import type { Booking, Technician } from "@/types/kaamigo";
import { formatINR, formatWarrantyExpiryDate } from "@/lib/format";

interface MyBookingsSheetProps {
  isOpen: boolean;
  bookings: Booking[];
  technicians: Technician[];
  onClose: () => void;
  onSelectBooking?: (bookingId: string) => void;
}

export function MyBookingsSheet({
  isOpen,
  bookings,
  technicians,
  onClose,
  onSelectBooking,
}: MyBookingsSheetProps) {
  const getTechName = (id: string | null) =>
    technicians.find((t) => t.id === id)?.name ?? "Assigned Adajan Pro";

  const activeWarrantyCount = bookings.filter(
    (b) => b.status === "COMPLETED" && Boolean(b.warranty_expires_at)
  ).length;

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-label="My Bookings and Active Warranties"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="fixed inset-0 z-50 flex items-end justify-center bg-[#0F1115]/60 p-0 backdrop-blur-xs sm:items-center sm:p-4"
        >
          <motion.div
            initial={{ opacity: 0, y: 36, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 36, scale: 0.97 }}
            transition={{ type: "spring", stiffness: 360, damping: 30 }}
            onClick={(e) => e.stopPropagation()}
            className="flex max-h-[88dvh] w-full max-w-md flex-col overflow-hidden rounded-t-[30px] bg-white shadow-2xl sm:rounded-[30px]"
          >
        {/* Mobile Sheet Grabber */}
        <div className="flex justify-center pt-2.5 sm:hidden">
          <span className="h-1 w-10 rounded-full bg-black/15" />
        </div>

        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#E5E7EB] px-4 py-3.5">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#ECFDF5] text-[#059669]">
              <ShieldCheck className="h-5 w-5" />
            </span>
            <div>
              <h2 className="font-heading text-sm font-extrabold text-[#0F1115]">
                My Bookings &amp; Active Warranties
              </h2>
              <p className="text-[11px] text-[#6B7280]">
                {activeWarrantyCount > 0
                  ? `${activeWarrantyCount} active 15-day warranty ${
                      activeWarrantyCount === 1 ? "shield" : "shields"
                    } saved`
                  : "Permanent digital bills & 15-day rework shields"}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close bookings drawer"
            className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#F8FAFC] text-[#6B7280] hover:bg-slate-200 hover:text-[#0F1115]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Bookings & Permanent Digital Invoices List */}
        <div className="flex-1 space-y-3 overflow-y-auto bg-[#F8FAFC] p-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:pb-4">
          {bookings.length === 0 ? (
            <div className="rounded-2xl border border-[#E5E7EB] bg-white p-5 text-center">
              <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-2xl bg-[#ECFDF5] text-[#059669]">
                <CheckCircle2 className="h-6 w-6" />
              </div>
              <h3 className="mt-3 font-heading text-sm font-extrabold text-[#0F1115]">
                No Active Bookings Yet
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-[#6B7280]">
                Book a verified electrician, plumber, or AC technician in
                Adajan. Completed receipts and 15-day warranty certificates are
                saved here automatically.
              </p>
            </div>
          ) : (
            bookings.map((booking) => {
              const isCompleted = booking.status === "COMPLETED";
              const isBilled = booking.status === "BILLED";
              const totalBill =
                booking.labor_amount +
                booking.parts_amount +
                (booking.platform_fee_customer || 20);

              return (
                <button
                  key={booking.id}
                  type="button"
                  onClick={() => onSelectBooking?.(booking.id)}
                  className={`w-full rounded-2xl border bg-white p-3.5 text-left shadow-2xs transition hover:shadow-md ${
                    isCompleted
                      ? "border-[#059669]/35 hover:border-[#059669]"
                      : "border-[#E5E7EB] hover:border-[#BE1E36]"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-heading text-xs font-extrabold text-[#0F1115]">
                      #{booking.id} • {booking.trade}
                    </span>

                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[10px] font-extrabold ${
                        isCompleted
                          ? "bg-[#ECFDF5] text-[#059669]"
                          : isBilled
                          ? "bg-[#FFFBEB] text-[#D97706]"
                          : booking.status === "CANCELLED"
                          ? "bg-slate-100 text-[#6B7280]"
                          : "bg-[#FDF2F4] text-[#BE1E36]"
                      }`}
                    >
                      {isCompleted ? "PAID • COMPLETED" : booking.status}
                    </span>
                  </div>

                  <div className="mt-2 flex items-start justify-between gap-2.5">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-bold text-[#374151]">
                        {booking.ai_detected_issue ??
                          (booking.issue_note || "Home repair visit")}
                      </p>
                      <p className="mt-0.5 text-[11px] text-[#6B7280]">
                        Pro:{" "}
                        <strong className="text-[#374151]">
                          {getTechName(booking.technician_id)}
                        </strong>
                        {booking.payment_method
                          ? ` • ${
                              booking.payment_method === "CASH"
                                ? "Cash / Personal UPI"
                                : "UPI"
                            }`
                          : ""}
                      </p>

                      {(booking.labor_amount > 0 ||
                        booking.parts_amount > 0) && (
                        <div className="mt-1.5 inline-flex items-center gap-1.5 text-[11px] font-extrabold text-[#0F1115]">
                          <Receipt className="h-3.5 w-3.5 text-[#BE1E36]" />
                          <span>Total: {formatINR(totalBill)}</span>
                          {booking.hardware_shop_name && (
                            <span className="font-semibold text-[#D97706]">
                              • Receipt Attached
                            </span>
                          )}
                        </div>
                      )}
                    </div>

                    {booking.receipt_photo_url && (
                      <div className="relative h-12 w-10 shrink-0 overflow-hidden rounded-lg border border-[#D97706]/40 bg-white">
                        <Image
                          src={booking.receipt_photo_url}
                          alt="Saved shop receipt"
                          fill
                          unoptimized
                          className="object-cover"
                        />
                      </div>
                    )}
                  </div>

                  {/* Bottom Warranty Shield & Rating Strip */}
                  <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-[#E5E7EB] pt-2 text-[11px]">
                    {booking.warranty_expires_at ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-[#0F1115] px-2.5 py-0.5 text-[10px] font-extrabold text-[#34D399]">
                        <ShieldCheck className="h-3 w-3" />
                        15d Warranty until{" "}
                        {formatWarrantyExpiryDate(booking.warranty_expires_at)}
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-[#6B7280]">
                        <CalendarClock className="h-3.5 w-3.5" />
                        {booking.lane === "URGENT"
                          ? "Urgent Lane"
                          : booking.scheduled_slot ?? "Scheduled"}
                      </span>
                    )}

                    <div className="flex items-center gap-1.5">
                      {booking.customer_rating && (
                        <span className="inline-flex items-center gap-0.5 font-bold text-[#D97706]">
                          <Star className="h-3 w-3 fill-[#D97706] text-[#D97706]" />
                          {booking.customer_rating}.0
                        </span>
                      )}
                      <span className="inline-flex items-center gap-0.5 font-bold text-[#BE1E36]">
                        Inspect
                        <ChevronRight className="h-3.5 w-3.5" />
                      </span>
                    </div>
                  </div>
                </button>
              );
            })
          )}
        </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
