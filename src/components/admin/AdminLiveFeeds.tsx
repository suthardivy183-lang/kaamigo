"use client";

import React from "react";
import {
  ArrowDownLeft,
  ArrowUpRight,
  Receipt,
  ShieldCheck,
  Star,
  Wallet,
} from "lucide-react";
import { formatINR, formatWarrantyExpiryDate } from "@/lib/format";
import type {
  Booking,
  Technician,
  WalletTransaction,
} from "@/types/kaamigo";

interface AdminLiveFeedsProps {
  technicians: Technician[];
  bookings: Booking[];
  walletTransactions: WalletTransaction[];
}

export function AdminLiveFeeds({
  technicians,
  bookings,
  walletTransactions,
}: AdminLiveFeedsProps) {
  const getTechName = (id: string | null) =>
    technicians.find((t) => t.id === id)?.name ?? "Technician";

  return (
    <div className="space-y-5">
      {/* 1. Live Wallet Transaction Feed */}
      <section className="rounded-2xl border border-[#E5E7EB] bg-white p-4 shadow-2xs">
        <div className="flex items-center justify-between border-b border-[#E5E7EB] pb-3">
          <div className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#ECFDF5] text-[#059669]">
              <Wallet className="h-4 w-4" />
            </span>
            <div>
              <h2 className="font-heading text-sm font-extrabold text-[#0F1115]">
                Live Wallet Transaction Feed
              </h2>
              <p className="text-[11px] text-[#6B7280]">
                Instant ₹30 Start-OTP deductions &amp; UPI top-ups
              </p>
            </div>
          </div>

          <span className="rounded-full bg-[#F8FAFC] px-2.5 py-0.5 text-[11px] font-extrabold text-[#374151] ring-1 ring-[#E5E7EB]">
            {walletTransactions.length}
          </span>
        </div>

        <div className="mt-3 max-h-60 space-y-2 overflow-y-auto pr-0.5">
          {walletTransactions.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[#E5E7EB] bg-[#F8FAFC] p-4 text-center text-xs text-[#6B7280]">
              No wallet ledger entries yet. Verify a Start-OTP or top up on
              /partner to watch live entries stream in.
            </div>
          ) : (
            walletTransactions.slice(0, 8).map((tx) => {
              const isCredit = tx.amount > 0;
              return (
                <div
                  key={tx.id}
                  className="animate-slide-up-fade flex items-center justify-between gap-2.5 rounded-xl border border-[#E5E7EB] bg-[#F8FAFC] p-2.5 text-xs"
                >
                  <div className="flex min-w-0 items-start gap-2">
                    <span
                      className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-lg ${
                        isCredit
                          ? "bg-[#ECFDF5] text-[#059669]"
                          : "bg-[#FDF2F4] text-[#BE1E36]"
                      }`}
                    >
                      {isCredit ? (
                        <ArrowDownLeft className="h-3.5 w-3.5" />
                      ) : (
                        <ArrowUpRight className="h-3.5 w-3.5" />
                      )}
                    </span>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-bold text-[#0F1115]">
                          {getTechName(tx.technician_id)}
                        </span>
                        {tx.booking_id && (
                          <span className="rounded bg-[#0F1115] px-1.5 py-0.5 text-[9px] font-extrabold text-white">
                            #{tx.booking_id}
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 truncate text-[11px] text-[#6B7280]">
                        {tx.description}
                      </p>
                    </div>
                  </div>

                  <div className="shrink-0 text-right">
                    <div
                      className={`font-heading text-xs font-black tabular-nums-strict ${
                        isCredit ? "text-[#059669]" : "text-[#BE1E36]"
                      }`}
                    >
                      {isCredit
                        ? `+${formatINR(tx.amount)}`
                        : `−${formatINR(Math.abs(tx.amount))}`}
                    </div>
                    <div className="text-[10px] font-semibold text-[#6B7280] tabular-nums-strict">
                      Bal {formatINR(tx.balance_after)}
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </section>

      {/* 2. Recent Digital Invoices & Active Jobs */}
      <section className="rounded-2xl border border-[#E5E7EB] bg-white p-4 shadow-2xs">
        <div className="flex items-center justify-between border-b border-[#E5E7EB] pb-3">
          <div className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#FDF2F4] text-[#BE1E36]">
              <Receipt className="h-4 w-4" />
            </span>
            <div>
              <h2 className="font-heading text-sm font-extrabold text-[#0F1115]">
                Recent Digital Invoices &amp; Jobs
              </h2>
              <p className="text-[11px] text-[#6B7280]">
                Live receipts, UPI/Cash settlements &amp; 15d warranties
              </p>
            </div>
          </div>

          <span className="rounded-full bg-[#F8FAFC] px-2.5 py-0.5 text-[11px] font-extrabold text-[#374151] ring-1 ring-[#E5E7EB]">
            {bookings.length}
          </span>
        </div>

        <div className="mt-3 max-h-64 space-y-2.5 overflow-y-auto pr-0.5">
          {bookings.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[#E5E7EB] bg-[#F8FAFC] p-5 text-center">
              <div className="mx-auto flex h-9 w-9 items-center justify-center rounded-xl bg-white text-[#6B7280] ring-1 ring-[#E5E7EB]">
                <Receipt className="h-4 w-4" />
              </div>
              <p className="mt-2 font-heading text-xs font-extrabold text-[#0F1115]">
                Ready for Next Judge Demo
              </p>
              <p className="mt-0.5 text-[11px] text-[#6B7280]">
                Scan the QR code above or book a technician on /customer to
                watch live bookings &amp; digital bills stream here.
              </p>
            </div>
          ) : (
            bookings.slice(0, 8).map((booking) => {
              const totalBill =
                booking.labor_amount +
                booking.parts_amount +
                (booking.platform_fee_customer || 20);
              const hasInvoice =
                booking.status === "BILLED" || booking.status === "COMPLETED";

              return (
                <div
                  key={booking.id}
                  className="animate-slide-up-fade rounded-xl border border-[#E5E7EB] bg-[#F8FAFC] p-3 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <span className="font-heading font-extrabold text-[#0F1115]">
                        #{booking.id}
                      </span>
                      <span className="text-[#6B7280]">•</span>
                      <span className="font-semibold text-[#374151]">
                        {booking.customer_name}
                      </span>
                    </div>

                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold ${
                        booking.status === "COMPLETED"
                          ? "bg-[#ECFDF5] text-[#059669]"
                          : booking.status === "BILLED"
                          ? "bg-[#FFFBEB] text-[#D97706]"
                          : booking.status === "IN_PROGRESS"
                          ? "bg-[#EFF6FF] text-[#2563EB]"
                          : booking.status === "CANCELLED"
                          ? "bg-slate-200 text-[#6B7280]"
                          : "bg-[#FDF2F4] text-[#BE1E36]"
                      }`}
                    >
                      {booking.status}
                    </span>
                  </div>

                  <p className="mt-1 truncate text-[11px] text-[#6B7280]">
                    Pro:{" "}
                    <strong className="text-[#374151]">
                      {getTechName(booking.technician_id)}
                    </strong>{" "}
                    • {booking.ai_detected_issue ?? booking.trade}
                  </p>

                  {hasInvoice && (
                    <div className="mt-2 flex flex-wrap items-center justify-between gap-1.5 border-t border-[#E5E7EB] pt-2 text-[11px]">
                      <span className="font-heading font-black text-[#0F1115] tabular-nums-strict">
                        Bill: {formatINR(totalBill)}{" "}
                        <span className="font-sans text-[10px] font-semibold text-[#6B7280]">
                          (Labor {formatINR(booking.labor_amount)} + Parts{" "}
                          {formatINR(booking.parts_amount)} + ₹20)
                        </span>
                      </span>

                      {booking.payment_method && (
                        <span className="rounded bg-white px-1.5 py-0.5 text-[10px] font-extrabold text-[#059669] ring-1 ring-[#059669]/25">
                          {booking.payment_method}
                        </span>
                      )}
                    </div>
                  )}

                  {(booking.warranty_expires_at || booking.customer_rating) && (
                    <div className="mt-1.5 flex items-center justify-between gap-2 text-[10px]">
                      {booking.warranty_expires_at && (
                        <span className="inline-flex items-center gap-1 font-bold text-[#059669]">
                          <ShieldCheck className="h-3 w-3" />
                          15d Warranty until{" "}
                          {formatWarrantyExpiryDate(
                            booking.warranty_expires_at
                          )}
                        </span>
                      )}
                      {booking.customer_rating && (
                        <span className="inline-flex items-center gap-0.5 font-extrabold text-[#D97706]">
                          <Star className="h-3 w-3 fill-[#D97706] text-[#D97706]" />
                          {booking.customer_rating}.0
                        </span>
                      )}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      </section>
    </div>
  );
}
