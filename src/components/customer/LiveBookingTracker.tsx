"use client";
import { JobContact } from "@/components/JobContact";

import React from "react";
import { getBookingPin } from "@/lib/booking-client";
import { useKaamigoClock } from "@/lib/store";
import {
  BadgeCheck,
  MapPin,
  Phone,
  ShieldCheck,
  Star,
  Wrench,
} from "lucide-react";
import { DigitalBillCheckout } from "@/components/customer/DigitalBillCheckout";
import { WarrantyAndRatingView } from "@/components/customer/WarrantyAndRatingView";
import { CopyButton } from "@/components/prestigeui/copy-button";
import { AnimatedShinyText } from "@/components/ui/animated-shiny-text";
import { SpotlightCard } from "@/components/ui/spotlight-card";
import type { Booking, Technician } from "@/types/kaamigo";

function getSingleEtaMinutes(distanceKm: number): number {
  return Math.max(6, Math.round(distanceKm * 4 + 5));
}

interface LiveBookingTrackerProps {
  booking: Booking;
  technician: Technician | undefined;
  onCancelBeforeOtp: (bookingId: string) => void;
  onPayBill: (bookingId: string, method: "UPI" | "CASH") => Promise<void>;
  onSubmitRating: (
    bookingId: string,
    rating: number,
    review: string
  ) => Promise<void>;
  onStartNewBooking: () => void;
}

export function LiveBookingTracker({
  booking,
  technician,
  onCancelBeforeOtp,
  onPayBill,
  onSubmitRating,
  onStartNewBooking,
}: LiveBookingTrackerProps) {
  const now = useKaamigoClock();
  const seconds = Math.min(60,Math.max(0, Math.ceil((Date.parse(booking.offer_expires_at ?? "") - now) / 1000)));
  const pin = getBookingPin(booking.id);
  if (booking.status === "BILLED") {
    return (
      <DigitalBillCheckout
        booking={booking}
        technician={technician}
        onPay={onPayBill}
      />
    );
  }

  if (booking.status === "COMPLETED") {
    return (
      <WarrantyAndRatingView
        booking={booking}
        technician={technician}
        onSubmitRating={onSubmitRating}
        onStartNewBooking={onStartNewBooking}
      />
    );
  }

  const isRequested = booking.status === "REQUESTED";
  const isAccepted = booking.status === "ACCEPTED";
  const isInProgress = booking.status === "IN_PROGRESS";
  const isCancelled = booking.status === "CANCELLED";
  const isPreOtp = isRequested || isAccepted;

  const fullName = technician?.name ?? "your technician";
  const firstName = fullName.split(" ")[0];
  const etaMins = technician ? getSingleEtaMinutes(technician.distance_km) : 8;
  const hasPhotoOrTools =
    Boolean(booking.issue_photo_url) || booking.ai_tools_checklist.length > 0;

  return (
    <div className="animate-slide-up-fade space-y-4">
      {/* 1. Uber-Style Top Arrival Status Banner */}
      <section className="space-y-3 border-b border-black/[0.08] pb-4">
        {isRequested && (
          <>
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-[#52525B]">
                Booking #{booking.id}
              </span>
              <span className="rounded-full bg-[#F3F4F6] px-2.5 py-0.5 text-[11px] font-semibold text-[#09090B]">
                {seconds > 0 ? `${seconds}s left` : "Finding a match…"}
              </span>
            </div>

            <h1 className="font-heading text-lg font-extrabold tracking-tight text-[#09090B]">
              Waiting for {fullName} to confirm...
            </h1>

            {(booking.attempted_ids?.length ?? 0)>1 && <p role="status" className="text-xs font-semibold text-crimson">Trying another nearby technician · ₹{technician?.visiting_fee} visit</p>}
            {/* Smooth Pulsing Black Progress Bar */}
            <div className="relative h-1.5 w-full overflow-hidden rounded-full bg-neutral-200">
              <div className="animate-uber-progress absolute inset-y-0 left-0 w-2/5 rounded-full bg-[#09090B]" />
            </div>

            <p className="text-xs text-[#52525B]">
              {booking.lane === "URGENT"
                ? `Nearby in Adajan (${technician?.distance_km ?? 0.8} km) · Checking availability`
                : `Scheduled slot: ${booking.scheduled_slot}`}
            </p>
          </>
        )}

        {isAccepted && (
          <>
            <div className="flex items-start justify-between gap-3">
              <div>
                <span className="text-xs font-medium text-[#52525B]">
                  Booking #{booking.id} · Confirmed
                </span>
                <h1 className="mt-0.5 font-heading text-xl font-extrabold tracking-tight text-[#09090B]">
                  {booking.scheduled_slot ? `${firstName} confirmed your visit` : `${firstName} is on the way`}
                </h1>
                <p className="mt-0.5 text-xs text-[#52525B]">
                  {booking.scheduled_slot ?? `${technician?.distance_km} km away`} ·{" "}
                  {booking.customer_address.split(",")[0]}
                </p>
              </div>

              {/* Bold Black ETA Badge (e.g. 8 min) */}
              {!booking.scheduled_slot && <div className="flex shrink-0 flex-col items-center justify-center rounded-xl bg-[#09090B] px-3.5 py-2 text-white shadow-xs">
                <span className="font-heading text-base leading-none font-extrabold tabular-nums-strict">
                  {etaMins} min
                </span>
                <span className="mt-0.5 text-[10px] font-medium text-neutral-300">
                  ETA
                </span>
              </div>}
            </div>
          </>
        )}

        {isInProgress && (
          <>
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="relative flex h-2.5 w-2.5">
                  <span className="animate-pulse-ring absolute inline-flex h-full w-full rounded-full bg-[#059669]" />
                  <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-[#059669]" />
                </span>
                <h1 className="font-heading text-xl font-extrabold tracking-tight text-[#09090B]">
                  Work in progress
                </h1>
              </div>

              <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-[#059669] ring-1 ring-emerald-200">
                <ShieldCheck className="h-3.5 w-3.5" />
                <AnimatedShinyText className="text-[#059669]">
                  15-Day Warranty Armed
                </AnimatedShinyText>
              </span>
            </div>

            <p className="text-xs text-[#52525B]">
              Start PIN verified for #{booking.id}. Once finished, {firstName}{" "}
              will send your itemized bill right here.
            </p>
          </>
        )}

        {isCancelled && (
          <div>
            <h1 className="font-heading text-lg font-extrabold text-[#09090B]">
              Booking #{booking.id} cancelled
            </h1>
            <p className="mt-1 text-xs text-[#52525B]">
              {booking.cancel_reason === "NO_MATCH" ? "No other nearby technician was available at your fee. You can try again later." : "You can choose another technician anytime."} No fee was charged.
            </p>
          </div>
        )}
      </section>

      {isAccepted && <JobContact booking={booking}/>}
      {/* 2. Uber-Style 4-Digit Start PIN Bar */}
      {isAccepted && pin && (
        <section className="flex flex-col gap-3 rounded-2xl bg-neutral-950 p-3.5 text-white shadow-md min-[400px]:flex-row min-[400px]:items-center min-[400px]:justify-between">
          <div>
            <div className="font-heading text-xs font-bold tracking-tight text-white">
              Start Work PIN
            </div>
            <p className="mt-0.5 text-[11px] text-neutral-400">
              Share at door · Unlocks 15-day warranty
            </p>
          </div>

          <div className="flex shrink-0 items-center justify-between gap-1.5 min-[400px]:justify-end">
            <div className="flex items-center gap-1.5">
              {pin.split("").map((digit, i) => (
                <span
                  key={`${digit}-${i}`}
                  className="flex h-10 w-9 items-center justify-center rounded-lg bg-white font-heading text-lg font-black text-[#09090B] tabular-nums-strict min-[400px]:w-8"
                >
                  {digit}
                </span>
              ))}
            </div>
            <CopyButton
              textToCopy={pin}
              aria-label="Copy start work PIN"
              title="Copy PIN"
              className="ml-0.5 h-10 w-10 rounded-lg border-white/15 bg-white/10 px-0 text-white hover:bg-white/20 min-[400px]:w-9"
            />
          </div>
        </section>
      )}

      {/* 3. Technician Quick Strip (21st.dev SpotlightCard) */}
      {technician && !isCancelled && (
        <SpotlightCard
          spotlightColor="rgba(5, 150, 105, 0.08)"
          className="rounded-2xl border border-white/80 bg-white/75 p-4 backdrop-blur-md"
        >
          <div className="flex items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-3">
              <div className="relative shrink-0">
                <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[#09090B] font-heading text-sm font-bold text-white">
                  {technician.avatar_initials}
                </div>
                {technician.verified && (
                  <span className="absolute -right-0.5 -bottom-0.5 flex h-4.5 w-4.5 items-center justify-center rounded-full bg-white">
                    <BadgeCheck className="h-4 w-4 fill-[#059669] text-white" />
                  </span>
                )}
              </div>

              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <h2 className="truncate font-heading text-sm font-bold text-[#09090B]">
                    {technician.name}
                  </h2>
                  <span className="inline-flex shrink-0 items-center gap-0.5 text-xs font-semibold text-[#09090B]">
                    <Star className="h-3 w-3 fill-[#09090B] text-[#09090B]" />
                    {technician.rating ? technician.rating.toFixed(1) : "New"}
                  </span>
                </div>
                <p className="mt-0.5 text-xs text-[#52525B]">
                  {technician.trade}
                  {hasPhotoOrTools
                    ? " · Carrying tools from your photo"
                    : " · Verified neighborhood pro"}
                </p>
              </div>
            </div>

            {(isAccepted || isInProgress) && <a
              href={`tel:${technician.phone.replace(/\s+/g, "")}`}
              aria-label={`Call ${technician.name}`}
              title={`Call ${technician.phone}`}
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#F3F4F6] text-[#09090B] transition hover:bg-[#09090B] hover:text-white"
            >
              <Phone className="h-4 w-4" />
            </a>}
          </div>

          {/* Compact Tools & Address Strip */}
          <div className="mt-3 space-y-2 border-t border-black/[0.06] pt-3">
            {booking.ai_tools_checklist.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5">
                <Wrench className="h-3.5 w-3.5 shrink-0 text-[#52525B]" />
                {booking.ai_tools_checklist.map((tool) => (
                  <span
                    key={tool}
                    className="rounded-md bg-black/[0.05] px-2 py-0.5 text-[11px] font-medium text-[#09090B]"
                  >
                    {tool}
                  </span>
                ))}
              </div>
            )}

            <p className="flex items-center gap-1.5 text-[11px] text-[#52525B]">
              <MapPin className="h-3.5 w-3.5 shrink-0 text-[#09090B]" />
              <span className="truncate">{booking.customer_address}</span>
            </p>
          </div>
        </SpotlightCard>
      )}

      {/* 4. Subtle Cancel Booking Link (with Reassuring Free-Cancel Subtext) */}
      {isPreOtp && (
        <div className="pt-1 text-center">
          <button
            type="button"
            onClick={() => onCancelBeforeOtp(booking.id)}
            className="text-xs font-semibold text-[#52525B] underline decoration-neutral-300 underline-offset-4 transition hover:text-[#BE1E36] hover:decoration-[#BE1E36]"
          >
            Cancel Booking
          </button>
          <p className="mt-1 text-[11px] text-[#52525B]">
            Free cancel before PIN is shared — ₹0 charged to pro
          </p>
        </div>
      )}

      {isCancelled && (
        <button
          type="button"
          onClick={onStartNewBooking}
          className="h-12 w-full rounded-xl bg-[#09090B] text-sm font-semibold text-white transition hover:bg-[#27272A]"
        >
          Book Another Repair
        </button>
      )}
    </div>
  );
}
