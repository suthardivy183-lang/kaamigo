"use client";
import { JobContact } from "@/components/JobContact";

import React, { useRef, useState } from "react";
import Image from "next/image";
import {
  AlertCircle,
  KeyRound,
  MapPin,
  ShieldCheck,
  Wrench,
} from "lucide-react";
import type { Booking, Technician } from "@/types/kaamigo";
import type { StartOtpVerificationResult } from "@/lib/store";

export interface WalletDeductionAnimationState {
  bookingId: string;
  previousBalance: number;
  newBalance: number;
  deductedAmount: number;
}

interface ActiveJobOtpCardProps {
  booking: Booking;
  technician: Technician;
  onVerifyOtp: (
    bookingId: string,
    otp: string
  ) => Promise<StartOtpVerificationResult>;
}

export function ActiveJobOtpCard({
  booking,
  technician,
  onVerifyOtp,
}: ActiveJobOtpCardProps) {
  const [digits, setDigits] = useState<[string, string, string, string]>([
    "",
    "",
    "",
    "",
  ]);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isVerifying, setIsVerifying] = useState(false);

  const inputRefs = useRef<Array<HTMLInputElement | null>>([
    null,
    null,
    null,
    null,
  ]);

  const enteredCode = digits.join("");

  const handleDigitChange = (index: number, rawVal: string) => {
    setErrorMessage(null);
    const cleaned = rawVal.replace(/\D/g, "");

    if (cleaned.length > 1) {
      const pasted = cleaned.slice(0, 4).split("");
      const next: [string, string, string, string] = ["", "", "", ""];
      for (let i = 0; i < 4; i++) {
        next[i] = pasted[i] ?? digits[i] ?? "";
      }
      setDigits(next);
      inputRefs.current[Math.min(3, cleaned.length)]?.focus();
      return;
    }

    const nextDigit = cleaned.slice(-1);
    const next: [string, string, string, string] = [...digits];
    next[index] = nextDigit;
    setDigits(next);

    if (nextDigit && index < 3) {
      inputRefs.current[index + 1]?.focus();
    }
  };

  const handleKeyDown = (
    index: number,
    event: React.KeyboardEvent<HTMLInputElement>
  ) => {
    if (event.key === "Backspace" && !digits[index] && index > 0) {
      inputRefs.current[index - 1]?.focus();
    }
    if (event.key === "Enter" && enteredCode.length === 4) {
      void handleSubmitOtp();
    }
  };

  const handleSubmitOtp = async () => {
    if (enteredCode.length < 4) {
      setErrorMessage("Enter all 4 digits from the customer's Start PIN.");
      return;
    }

    setIsVerifying(true);
    setErrorMessage(null);
    const res = await onVerifyOtp(booking.id, enteredCode);
    setIsVerifying(false);

    if (!res.ok) {
      setErrorMessage(res.error ?? "Incorrect 4-digit PIN.");
    }
  };

  return (
    <section className="animate-slide-up-fade space-y-3.5">
      {/* Compact Destination Header */}
      <div className="flex items-start justify-between gap-2.5 rounded-2xl border border-white/10 bg-[#1F2937] p-3.5">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5 text-[11px] font-bold text-amber-300">
            <span>{booking.scheduled_slot ?? "ON THE WAY"} · #{booking.id}</span>
            <span>·</span>
            <span>{technician.distance_km} km</span>
          </div>
          <h2 className="mt-0.5 font-heading text-base font-extrabold text-white">
            {booking.customer_name}
          </h2>
          <p className="mt-0.5 flex items-start gap-1 text-xs text-slate-300">
            <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#FF6B81]" />
            <span className="line-clamp-1">{booking.customer_address}</span>
          </p>
          <a className="mt-2 inline-block text-xs font-bold text-emerald-300 underline" target="_blank" rel="noopener noreferrer" href={`https://www.google.com/maps/dir/?api=1&destination=${booking.customer_lat},${booking.customer_lng}`}>Get directions</a>
          {booking.ai_tools_checklist.length > 0 && (
            <p className="mt-1.5 truncate text-[11px] text-emerald-300">
              <Wrench className="mr-1 inline h-3 w-3" />
              {booking.ai_tools_checklist.join(" · ")}
            </p>
          )}
        </div>

        {booking.issue_photo_url && (
          <div className="relative h-14 w-16 shrink-0 overflow-hidden rounded-xl border border-white/15 bg-black">
            <Image
              src={booking.issue_photo_url}
              alt="Customer fault"
              fill
              unoptimized
              className="object-cover"
            />
          </div>
        )}
      </div>

      <JobContact booking={booking} partner/>
      {/* Prominent 4-Box Numeric "Enter Customer Start PIN" Pad */}
      <div className="rounded-2xl border border-white/10 bg-[#1F2937] p-4">
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 font-heading text-xs font-extrabold text-white">
            <KeyRound className="h-4 w-4 text-[#34D399]" />
            Enter Customer Start PIN
          </span>
          <span className="text-[11px] font-medium text-slate-400">
            ₹{booking.platform_fee_tech} flat fee on verify
          </span>
        </div>

        <div className="mt-3 grid grid-cols-4 gap-2.5">
          {digits.map((digit, index) => (
            <input
              key={index}
              ref={(el) => {
                inputRefs.current[index] = el;
              }}
              type="text"
              inputMode="numeric"
              maxLength={4}
              value={digit}
              aria-label={`Start PIN digit ${index + 1}`}
              onChange={(e) => handleDigitChange(index, e.target.value)}
              onKeyDown={(e) => handleKeyDown(index, e)}
              className={`h-14 w-full rounded-xl border-2 bg-[#111827] text-center font-heading text-2xl font-black text-white transition focus:outline-none tabular-nums-strict ${
                errorMessage
                  ? "border-[#FF6B81]"
                  : digit
                  ? "border-[#34D399]"
                  : "border-white/15 focus:border-[#34D399]"
              }`}
            />
          ))}
        </div>

        {errorMessage && (
          <div className="mt-2.5 flex items-center gap-1.5 text-xs font-semibold text-[#FF6B81]">
            <AlertCircle className="h-3.5 w-3.5 shrink-0" />
            <span>{errorMessage}</span>
          </div>
        )}

        <button
          type="button"
          disabled={isVerifying}
          onClick={() => void handleSubmitOtp()}
          className="mt-3.5 flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#059669] px-4 font-heading text-sm font-black text-white shadow-lg transition hover:bg-[#047857] active:scale-[0.98] disabled:opacity-60"
        >
          <ShieldCheck className="h-4 w-4" />
          <span>{isVerifying ? "Verifying PIN…" : "Verify PIN & Start Work"}</span>
        </button>
      </div>
    </section>
  );
}
