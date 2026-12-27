"use client";
import {NotificationHub, AlertBell} from "@/components/Notifications";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { LocationPicker } from "@/components/LocationPicker";
import { jobPoint, withDistance, distance } from "@/lib/geo";
import { ADAJAN_CENTER } from "@/data/seed";
import { usePartnerProfile } from "@/hooks/usePartnerProfile";
import type { Technician } from "@/types/kaamigo";
import { PartnerOnboarding } from "@/components/partner/PartnerOnboarding";
import { ShieldCheck, Wallet, X } from "lucide-react";
import { useKaamigoClock, useKaamigoStore } from "@/lib/store";
import { formatINR } from "@/lib/format";
import { playOtpSuccessChime, playPartnerPingChime } from "@/lib/sound";
import { PartnerFloatingTopBar } from "@/components/partner/PartnerFloatingTopBar";
import { PartnerDutySheet } from "@/components/partner/PartnerDutySheet";
import { PartnerWalletDrawer } from "@/components/partner/PartnerWalletDrawer";
import { IncomingJobPingCard } from "@/components/partner/IncomingJobPingCard";
import {
  ActiveJobOtpCard,
  type WalletDeductionAnimationState,
} from "@/components/partner/ActiveJobOtpCard";
import { PartnerBillFormCard } from "@/components/partner/PartnerBillFormCard";
import { PartnerJobCompleteCard } from "@/components/partner/PartnerJobCompleteCard";

const PartnerDarkMap = dynamic(
  () => import("@/components/partner/PartnerDarkMap"),
  {
    ssr: false,
    loading: () => (
      <div className="h-full w-full animate-pulse bg-[#0B0F19]" />
    ),
  }
);

interface PartnerNoticeToast {
  id: string;
  tone: "emerald" | "amber";
  title: string;
  message: string;
}

export default function PartnerAppPage() {
  const { liveDemoPro, isHydrated } = useKaamigoStore();
  const { selected } = usePartnerProfile();
  if (!isHydrated) return <div className="min-h-dvh bg-partner-bg" />;
  if (selected && selected.application.status !== "ACTIVE") return <PartnerOnboarding />;
  const partner = selected ?? liveDemoPro;
  return <PartnerDashboard key={partner.id} partner={partner} />;
}

function PartnerDashboard({ partner }: { partner: Technician }) {
  const {
    walletTransactions,
    bookings,
    demoSettings,
    isHydrated,
    checkInTechnician,
    updateTechnician,
    setTechnicianOffline,
    acceptBooking,
    declineOrMissBooking,
    verifyStartOtpAndDeductFee,
    submitDigitalBill,
    recordWalletTransaction,
  } = useKaamigoStore();
  const nowMs = useKaamigoClock();
  const partnerFee=demoSettings.service_rules?.partnerFee??30;

  const [choosingLocation,setChoosingLocation] = useState(false);
  const [isWalletOpen, setIsWalletOpen] = useState(false);
  const [walletPulse, setWalletPulse] = useState(false);
  const [isProcessingPing, setIsProcessingPing] = useState(false);
  const [deductionToast, setDeductionToast] =
    useState<WalletDeductionAnimationState | null>(null);
  const [noticeToast, setNoticeToast] = useState<PartnerNoticeToast | null>(
    null
  );
  const [dismissedCompletedIds, setDismissedCompletedIds] = useState<string[]>(
    []
  );

  const seenRequestedIdsRef = useRef<Set<string>>(new Set());
  const prevBookingStatusRef = useRef<Map<string, string>>(new Map());

  const proTransactions = useMemo(
    () =>
      walletTransactions.filter((tx) => tx.technician_id === partner.id),
    [partner.id, walletTransactions]
  );

  const incomingRequestedBooking = useMemo(
    () =>
      bookings.find(
        (b) =>
          b.technician_id === partner.id && b.status === "REQUESTED"
      ) ?? null,
    [bookings, partner.id]
  );

  const activeAcceptedOrRunningBooking = useMemo(
    () =>
      bookings.find(
        (b) =>
          b.technician_id === partner.id &&
          (b.status === "ACCEPTED" ||
            b.status === "IN_PROGRESS" ||
            b.status === "BILLED")
      ) ?? null,
    [bookings, partner.id]
  );

  const completedTodayStats = useMemo(() => {
    const completed = bookings.filter(
      (b) => b.technician_id === partner.id && b.status === "COMPLETED"
    );
    return {
      count: completed.length,
      earnings: completed.reduce(
        (sum, b) => sum + b.labor_amount + b.parts_amount,
        0
      ),
    };
  }, [bookings, partner.id]);

  const celebratedCompletedBooking = useMemo(() => {
    const latestCompleted = bookings.find(
      (b) => b.technician_id === partner.id && b.status === "COMPLETED"
    );
    if (!latestCompleted) return null;
    if (dismissedCompletedIds.includes(latestCompleted.id)) return null;
    return latestCompleted;
  }, [bookings, dismissedCompletedIds, partner.id]);

  const pushNotice = useCallback(
    (tone: PartnerNoticeToast["tone"], title: string, message: string) => {
      const id = `pn-${Date.now()}`;
      setNoticeToast({ id, tone, title, message });
      window.setTimeout(() => {
        setNoticeToast((prev) => (prev?.id === id ? null : prev));
      }, 5200);
    },
    []
  );

  const triggerWalletPulse = useCallback(() => {
    setWalletPulse(true);
    window.setTimeout(() => setWalletPulse(false), 1600);
  }, []);

  // Chime on incoming ping + detect pre-OTP zero-fee cancel + detect customer payment completion
  useEffect(() => {
    if (!isHydrated) return;

    if (
      incomingRequestedBooking &&
      !seenRequestedIdsRef.current.has(incomingRequestedBooking.id)
    ) {
      seenRequestedIdsRef.current.add(incomingRequestedBooking.id);
      playPartnerPingChime();
    }

    const prevMap = prevBookingStatusRef.current;
    const nextMap = new Map<string, string>();

    for (const b of bookings) {
      if (b.technician_id !== partner.id) continue;
      nextMap.set(b.id, b.status);

      const prevStatus = prevMap.get(b.id);
      if (
        (prevStatus === "REQUESTED" || prevStatus === "ACCEPTED") &&
        b.status === "CANCELLED" &&
        !b.wallet_deducted
      ) {
        queueMicrotask(() => {
          pushNotice(
            "emerald",
            `Cancelled before PIN · ₹0 Deducted`,
            `${b.customer_name} cancelled #${b.id}. Wallet stays ${formatINR(
              partner.wallet_balance
            )} & you're back ONLINE.`
          );
        });
      }

      if (prevStatus && prevStatus !== "COMPLETED" && b.status === "COMPLETED") {
        playOtpSuccessChime();
        queueMicrotask(() => {
          setDismissedCompletedIds((prev) => prev.filter((id) => id !== b.id));
          setDeductionToast(null);
        });
      }
    }

    prevBookingStatusRef.current = nextMap;
  }, [
    bookings,
    incomingRequestedBooking,
    isHydrated,
    partner.id,
    partner.wallet_balance,
    pushNotice,
  ]);

  const handleToggleOnline = useCallback(async () => {
    if (partner.status === "BUSY") return;
    if (partner.status === "AVAILABLE") {
      await setTechnicianOffline(partner.id);
      return;
    }
    if (partner.wallet_balance < partnerFee) {
      setIsWalletOpen(true);
      return;
    }
    await checkInTechnician(partner.id);
  }, [
    checkInTechnician,
    partnerFee,
    partner.id,
    partner.status,
    partner.wallet_balance,
    setTechnicianOffline,
  ]);

  const handleGoOnlineOrRenew = useCallback(async () => {
    if (partner.wallet_balance < partnerFee) {
      setIsWalletOpen(true);
      return;
    }
    await checkInTechnician(partner.id);
    pushNotice(
      "emerald",
      "Duty Window Active",
      "You’re available for matching jobs within 3 km."
    );
  }, [
    checkInTechnician,
    partnerFee,
    partner.id,
    partner.wallet_balance,
    pushNotice,
  ]);

  const handleAcceptPing = useCallback(
    async (bookingId: string) => {
      setIsProcessingPing(true);
      setNoticeToast(null);
      try {
        await acceptBooking(bookingId, partner.id);
      } catch (error) {
        pushNotice("amber","Couldn’t accept job", (error as Error).message);
      } finally { setIsProcessingPing(false); }
    },
    [acceptBooking, partner.id,pushNotice]
  );

  const handleDeclinePing = useCallback(
    async (bookingId: string) => {
      setIsProcessingPing(true);
      prevBookingStatusRef.current.set(bookingId, "CANCELLED");
      try {
      const result = await declineOrMissBooking(bookingId, partner.id);

      if (result.putOnCooldown) {
        pushNotice(
          "amber",
          "Paused After 2 Missed Pings",
          "Tap GO ONLINE whenever you're ready to receive jobs again."
        );
      }
      } catch (error) {
        pushNotice("amber","Couldn’t decline job", (error as Error).message);
      } finally { setIsProcessingPing(false); }
    },
    [declineOrMissBooking, partner.id, pushNotice]
  );

  const handleVerifyOtp = useCallback(
    async (bookingId: string, otp: string) => {
      const result = await verifyStartOtpAndDeductFee(bookingId, partner.id, otp);
      if (
        result.ok &&
        result.previousBalance !== undefined &&
        result.newBalance !== undefined
      ) {
        playOtpSuccessChime();
        triggerWalletPulse();
        const toastData: WalletDeductionAnimationState = {
          bookingId,
          previousBalance: result.previousBalance,
          newBalance: result.newBalance,
          deductedAmount: result.deductedAmount ?? 30,
        };
        setDeductionToast(toastData);
        window.setTimeout(() => {
          setDeductionToast((prev) =>
            prev?.bookingId === bookingId ? null : prev
          );
        }, 6500);
      }
      return result;
    },
    [triggerWalletPulse, partner.id, verifyStartOtpAndDeductFee]
  );

  const handleSendBill = useCallback(
    async (
      bookingId: string,
      bill: Parameters<typeof submitDigitalBill>[1]
    ) => {
      try { await submitDigitalBill(bookingId, bill); }
      catch(error){pushNotice("amber","Bill could not be sent",error instanceof Error?error.message:"Try again.");return;}
      pushNotice(
        "emerald",
        `Digital Bill Sent (#${bookingId})`,
        "The receipt is available in the customer’s booking."
      );
    },
    [pushNotice, submitDigitalBill]
  );

  const handleUpiRecharge = useCallback(
    async (amount: number) => {
      const nextBalance = partner.wallet_balance + amount;
      await recordWalletTransaction({
        technician_id: partner.id,
        booking_id: null,
        amount,
        balance_after: nextBalance,
        description: `UPI Prepaid Wallet Recharge (+₹${amount}) — Instant Credit`,
      });
      triggerWalletPulse();
    },
    [
      partner.id,
      partner.wallet_balance,
      recordWalletTransaction,
      triggerWalletPulse,
    ]
  );

  const mapFocusBooking =
    incomingRequestedBooking ?? activeAcceptedOrRunningBooking;
  const mapPartner = useMemo(() => mapFocusBooking ? withDistance(partner,jobPoint(mapFocusBooking)) : partner, [partner,mapFocusBooking]);

  return (
    <NotificationHub partner={partner.id} bookings={bookings} onWallet={()=>setIsWalletOpen(true)}>
    <div className="flex min-h-[100dvh] w-full items-center justify-center bg-[#060911] sm:p-4">
      {/* Rapido Captain / Uber Driver Full-Bleed Dark Mobile Cockpit */}
      <div className="relative flex h-[100dvh] w-full max-w-md flex-col overflow-hidden bg-[#0B0F19] text-white sm:h-[min(860px,calc(100dvh-2rem))] sm:rounded-[32px] sm:border sm:border-white/12 sm:shadow-[0_24px_80px_rgba(0,0,0,0.75)]">
        {/* 1. BACKGROUND LAYER: Live Dark-Themed Leaflet Map (CartoDB dark_all) */}
        <div className="absolute inset-0">
          <PartnerDarkMap
            technician={mapPartner}
            activeBooking={mapFocusBooking}
          />
        </div>

        {/* 2. FLOATING TOP BAR (Avatar+Rating | Online/Offline Switch | Wallet Pill) */}
        <PartnerFloatingTopBar
          technician={mapPartner}
          nowMs={nowMs}
          walletPulse={walletPulse}
          onToggleOnline={() => void handleToggleOnline()}
          onOpenWallet={() => setIsWalletOpen(true)}
        />
        <div className="absolute top-[calc(max(0.75rem,env(safe-area-inset-top))+3rem)] inset-x-3 z-20 flex items-center justify-between gap-1">
        <Link href="/partner/join" className="apple-glass-dark rounded-full px-2.5 py-2 text-xs font-bold text-white hover:underline">
          {partner.application ? "My partner profile" : "Become a partner"} →
        </Link>

        {!mapFocusBooking && <button onClick={()=>setChoosingLocation(true)} className="apple-glass-dark rounded-full px-2.5 py-2 text-xs font-bold text-white">Set work location</button>}
        <AlertBell dark/>
        </div>
        {choosingLocation && <LocationPicker partner initial={{lat:partner.lat,lng:partner.lng,address:""}} onClose={()=>setChoosingLocation(false)}
          onConfirm={async place=>{
            if(mapFocusBooking) throw new Error("Finish the current request before moving your pin.");
            await updateTechnician(partner.id,{lat:place.lat,lng:place.lng,distance_km:Number(distance(place,ADAJAN_CENTER).toFixed(2))});
            pushNotice("emerald","Work location updated","New requests will use this pin.");
          }}/>}
        {/* 3. FLOATING TOAST LAYER (Start PIN Wallet Drop: ₹500 -> ₹470 (−₹30 flat fee)) */}
        {(deductionToast || noticeToast) && (
          <div className="pointer-events-none absolute inset-x-3 top-15 z-30 space-y-2">
            {deductionToast && (
              <div
                role="status"
                aria-live="polite"
                className="pointer-events-auto animate-slide-up-fade flex items-center justify-between gap-2.5 rounded-2xl border border-[#34D399] bg-[#064E3B]/95 px-3.5 py-3 text-white shadow-2xl backdrop-blur-md"
              >
                <div className="flex items-center gap-2.5">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#059669] text-white">
                    <Wallet className="h-4 w-4" />
                  </span>
                  <div>
                    <div className="font-heading text-xs font-black tabular-nums-strict">
                      {formatINR(deductionToast.previousBalance)} →{" "}
                      <span className="text-[#34D399]">
                        {formatINR(deductionToast.newBalance)}
                      </span>{" "}
                      (−{formatINR(deductionToast.deductedAmount)} flat fee)
                    </div>
                    <p className="text-[11px] text-emerald-100/90">
                      Keep 100% of your labor &amp; parts via UPI or Cash
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setDeductionToast(null)}
                  aria-label="Dismiss wallet toast"
                  className="rounded-lg p-1 text-emerald-200 hover:text-white"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            )}

            {noticeToast && (
              <div
                role="status"
                aria-live="polite"
                className={`pointer-events-auto animate-slide-up-fade flex items-start justify-between gap-2 rounded-2xl border px-3.5 py-2.5 text-xs shadow-xl backdrop-blur-md ${
                  noticeToast.tone === "emerald"
                    ? "border-[#059669]/60 bg-[#111827]/95 text-emerald-100"
                    : "border-amber-500/60 bg-[#111827]/95 text-amber-100"
                }`}
              >
                <div className="flex items-start gap-2">
                  <ShieldCheck
                    className={`mt-0.5 h-4 w-4 shrink-0 ${
                      noticeToast.tone === "emerald"
                        ? "text-[#34D399]"
                        : "text-amber-400"
                    }`}
                  />
                  <div>
                    <div className="font-bold text-white">
                      {noticeToast.title}
                    </div>
                    <p className="text-[11px] opacity-90">
                      {noticeToast.message}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setNoticeToast(null)}
                  aria-label="Dismiss alert"
                  className="rounded-lg p-0.5 text-slate-400 hover:text-white"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            )}
          </div>
        )}

        {/* 4. BOTTOM DUTY / RIDE-PING / START-PIN / QUICK-BILL GLASS SHEET OVER MAP */}
        <section className="apple-glass-dark absolute inset-x-0 bottom-0 z-20 flex max-h-[78%] flex-col rounded-t-[30px] border-x-0 border-b-0">
          {/* Drag Handle Pill */}
          <div className="flex shrink-0 justify-center pt-2.5 pb-1.5">
            <span className="h-1 w-10 rounded-full bg-white/25" />
          </div>

          <div className="flex-1 overflow-y-auto px-4 pt-1 pb-[max(2.5rem,calc(1.25rem+env(safe-area-inset-bottom)))] sm:pb-6">
            {!isHydrated ? (
              <div className="animate-pulse space-y-3 py-2">
                <div className="h-12 rounded-2xl bg-[#1F2937]" />
                <div className="h-16 rounded-2xl bg-[#1F2937]" />
              </div>
            ) : incomingRequestedBooking ? (
              /* Rapido-Style Incoming Job Alert Modal */
              <IncomingJobPingCard
                booking={incomingRequestedBooking}
                technician={mapPartner}
                isProcessing={isProcessingPing}
                onAccept={(id) => void handleAcceptPing(id)}
                onDeclineOrMiss={(id) => void handleDeclinePing(id)}
              />
            ) : activeAcceptedOrRunningBooking?.status === "ACCEPTED" ? (
              /* On Arrival: 4-Box Enter Customer Start PIN Pad */
              <ActiveJobOtpCard
                booking={activeAcceptedOrRunningBooking}
                technician={mapPartner}
                onVerifyOtp={handleVerifyOtp}
              />
            ) : activeAcceptedOrRunningBooking &&
              (activeAcceptedOrRunningBooking.status === "IN_PROGRESS" ||
                activeAcceptedOrRunningBooking.status === "BILLED") ? (
              /* Finish & Quick Digital Bill Screen */
              <PartnerBillFormCard
                booking={activeAcceptedOrRunningBooking}
                onSendBill={handleSendBill}
              />
            ) : (
              /* Standby Duty Sheet (GO ONLINE / Looking for jobs + Completion Celebration) */
              <div className="space-y-3.5">
                {celebratedCompletedBooking && (
                  <PartnerJobCompleteCard
                    booking={celebratedCompletedBooking}
                    onDismiss={() =>
                      setDismissedCompletedIds((prev) => [
                        ...prev,
                        celebratedCompletedBooking.id,
                      ])
                    }
                  />
                )}

                <PartnerDutySheet
                  technician={mapPartner}
                  demoSpeedMode={demoSettings.demo_speed_mode}
                  nowMs={nowMs}
                  jobsCompletedToday={completedTodayStats.count}
                  earningsToday={completedTodayStats.earnings}
                  onGoOnlineOrRenew={() => void handleGoOnlineOrRenew()}
                  onOpenWallet={() => setIsWalletOpen(true)}
                />
              </div>
            )}
          </div>
        </section>
      </div>

      {/* Crisp Dark Bottom-Sheet Wallet Ledger */}
      <PartnerWalletDrawer
        isOpen={isWalletOpen}
        technician={mapPartner}
        transactions={proTransactions}
        onClose={() => setIsWalletOpen(false)}
        onAddUpiRecharge={handleUpiRecharge}
      />
    </div>
    </NotificationHub>
  );
}
