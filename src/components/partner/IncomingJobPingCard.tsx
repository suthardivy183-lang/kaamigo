"use client";

import { useKaamigoClock } from "@/lib/store";
import React, { useState } from "react";
import Image from "next/image";
import {
  CheckCircle2,
  MapPin,
  ShieldCheck,
  Wrench,
  X,
  Zap,
  ZoomIn,
} from "lucide-react";
import { formatINR } from "@/lib/format";
import { SlideToConfirm } from "@/components/prestigeui/slide-to-confirm";
import type { Booking, Technician } from "@/types/kaamigo";

interface IncomingJobPingCardProps {
  booking: Booking;
  technician: Technician;
  isProcessing: boolean;
  onAccept: (bookingId: string) => void;
  onDeclineOrMiss: (bookingId: string) => void;
}

export function IncomingJobPingCard({
  booking,
  technician,
  isProcessing,
  onAccept,
  onDeclineOrMiss,
}: IncomingJobPingCardProps) {
  const [isPhotoZoomed, setIsPhotoZoomed] = useState(false);

  const now = useKaamigoClock();
  const seconds = booking.offer_expires_at ? Math.min(60, Math.max(0,Math.ceil((Date.parse(booking.offer_expires_at)-now)/1000))) : null;
  const tradeUpper = booking.trade.toUpperCase();
  const isUrgent = booking.lane === "URGENT";

  return (
    <>
      <section
        aria-live="assertive"
        className="animate-slide-up-fade space-y-3.5"
      >
        {/* Crisp Rapido-Style Alert Header: ⚡ URGENT ELECTRICAL JOB · 0.8 km away */}
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#BE1E36] px-3 py-1 font-heading text-[11px] font-black tracking-wide text-white uppercase shadow-md">
            <Zap className="h-3.5 w-3.5 fill-white" />
            {isUrgent ? "URGENT" : "SCHEDULED"} {tradeUpper} JOB ·{" "}
            {technician.distance_km} km away
          </span>

          <span className="font-mono text-xs font-bold text-slate-400">
            {seconds === null ? "New" : `${seconds}s left`}
          </span>
        </div>

        {booking.scheduled_slot && <p className="text-sm font-bold text-amber-300">{booking.scheduled_slot}</p>}
        {/* Customer Name + Tappable Issue Photo Thumbnail */}
        <div className="relative flex items-start justify-between gap-3 overflow-hidden rounded-2xl border border-emerald-400/25 bg-[#1F2937] p-3.5 shadow-[0_10px_28px_-12px_rgba(16,185,129,0.28)]">
          <div className="min-w-0 flex-1">
            <h2 className="font-heading text-base font-extrabold text-white">
              {booking.customer_name} · Adajan
            </h2>
            <p className="mt-1 flex items-start gap-1.5 text-xs text-slate-300">
              <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#FF6B81]" />
              <span className="line-clamp-2">{booking.customer_address}</span>
            </p>
            {booking.ai_detected_issue && (
              <p className="mt-1.5 text-xs font-semibold text-[#34D399]">
                Issue: {booking.ai_detected_issue}
              </p>
            )}
            {!booking.ai_detected_issue && booking.issue_note && (
              <p className="mt-1.5 line-clamp-2 text-xs italic text-slate-300">
                &ldquo;{booking.issue_note}&rdquo;
              </p>
            )}
          </div>

          {booking.issue_photo_url ? (
            <button
              type="button"
              onClick={() => setIsPhotoZoomed(true)}
              aria-label="Zoom customer issue photo"
              className="group relative h-20 w-24 shrink-0 overflow-hidden rounded-xl border border-white/15 bg-black shadow-md"
            >
              <Image
                src={booking.issue_photo_url}
                alt="Customer issue photo"
                fill
                unoptimized
                className="object-cover transition group-hover:scale-105"
              />
              <span className="absolute right-1 bottom-1 flex h-6 w-6 items-center justify-center rounded-full bg-black/75 text-white">
                <ZoomIn className="h-3.5 w-3.5" />
              </span>
            </button>
          ) : (
            <div className="shrink-0 text-right">
              <div className="font-heading text-base font-black text-[#34D399]">
                {formatINR(technician.visiting_fee)}
              </div>
              <div className="text-[10px] text-slate-400">Visit fee</div>
            </div>
          )}
        </div>

        {/* Clear "Carry These Tools" Chip Row */}
        {booking.ai_tools_checklist.length > 0 && (
          <div className="space-y-1.5">
            <div className="flex items-center gap-1.5 text-[11px] font-bold text-slate-300">
              <Wrench className="h-3.5 w-3.5 text-[#34D399]" />
              <span>Carry These Tools</span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {booking.ai_tools_checklist.map((item) => (
                <span
                  key={item}
                  className="rounded-lg border border-white/10 bg-[#1F2937] px-2.5 py-1 text-xs font-semibold text-white"
                >
                  {item}
                </span>
              ))}
            </div>
          </div>
        )}

        {/* Highlighted Earnings Bar */}
        <div className="flex items-center gap-2 rounded-xl border border-[#059669]/40 bg-[#059669]/15 px-3 py-2.5 text-xs font-semibold text-emerald-100">
          <ShieldCheck className="h-4 w-4 shrink-0 text-[#34D399]" />
          <span>
            Keep <strong className="text-white">100% of Labor &amp; Parts</strong>{" "}
            · Only ₹{booking.platform_fee_tech} flat fee after Start PIN.
          </span>
        </div>

        {/* Prestige UI SlideToConfirm (Uber Driver / Rapido Captain Swipe-to-Accept) + Quick Tap & Decline */}
        <div className="space-y-2.5 pt-0.5">
          <div className="w-full [--primary:#059669] [--primary-foreground:#ffffff] [--muted-foreground:#cbd5e1] [--background:#ffffff] [--foreground:#09090b]">
            <SlideToConfirm
              action={async () => {
                onAccept(booking.id);
              }}
              label="Slide to accept job"
              pendingLabel="Accepting job…"
              doneLabel="Job accepted!"
              disabled={isProcessing || seconds === 0}
              className="w-full rounded-2xl border-emerald-400/35 bg-emerald-500/12"
            />
          </div>

          <div className="flex items-center justify-between px-1">
            <button
              type="button"
              disabled={isProcessing || seconds === 0}
              onClick={() => onAccept(booking.id)}
              className="inline-flex items-center gap-1.5 text-xs font-bold text-[#34D399] transition hover:text-emerald-200 disabled:opacity-50"
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              1-Tap Accept
            </button>
            <button
              type="button"
              disabled={isProcessing || seconds === 0}
              onClick={() => onDeclineOrMiss(booking.id)}
              className="px-2 py-1 text-xs font-semibold text-slate-400 transition hover:text-white disabled:opacity-50"
            >
              Decline
              {technician.missed_pings === 1 ? " (1/2 before cooldown)" : ""}
            </button>
          </div>
        </div>
      </section>

      {/* Full-Screen Issue Photo Lightbox Modal */}
      {isPhotoZoomed && booking.issue_photo_url && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Customer issue photo zoom"
          onClick={() => setIsPhotoZoomed(false)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 p-4 backdrop-blur-sm"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="animate-slide-up-fade w-full max-w-md overflow-hidden rounded-3xl border border-white/15 bg-[#111827] shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-white/10 px-4 py-3">
              <span className="text-xs font-bold text-white">
                {booking.customer_name} ·{" "}
                {booking.ai_detected_issue ?? booking.trade}
              </span>
              <button
                type="button"
                onClick={() => setIsPhotoZoomed(false)}
                aria-label="Close photo"
                className="flex h-8 w-8 items-center justify-center rounded-full bg-white/10 text-white hover:bg-white/20"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="relative aspect-[4/3] w-full bg-black">
              <Image
                src={booking.issue_photo_url}
                alt="Zoomed customer fault photo"
                fill
                unoptimized
                className="object-contain"
              />
            </div>
          </div>
        </div>
      )}
    </>
  );
}
