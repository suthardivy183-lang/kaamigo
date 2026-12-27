"use client";
import {BookingHelp} from "@/components/customer/BookingHelp";
import {useServiceRules} from "@/lib/store";
import {NotificationHub} from "@/components/Notifications";

import React, { useCallback, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import Image from "next/image";
import { AnimatePresence, motion } from "motion/react";
import { toast } from "sonner";
import { ArrowLeft, Calendar, ChevronDown, ChevronUp, Zap } from "lucide-react";
import { LocationPicker } from "@/components/LocationPicker";
import { jobPoint, withDistance, inZone, type Place } from "@/lib/geo";
import { visitSlots, reserved, type RequestDetails } from "@/lib/dispatch";
import { getBookingPin } from "@/lib/booking-client";
import { ADAJAN_CENTER } from "@/data/seed";
import {
  buildSmartFallbackAnalysis,
  type ExpoSamplePhoto,
} from "@/data/expo-samples";
import { useKaamigoStore } from "@/lib/store";
import { useAuth } from "@/lib/auth-context";
import { formatINR } from "@/lib/format";
import {
  fileToCompressedDataUrl,
  imageUrlToJpegDataUrl,
} from "@/lib/image-utils";
import { playOtpSuccessChime } from "@/lib/sound";
import { CustomerHomeView } from "@/components/customer/CustomerHomeView";
import { ProblemDetailsView } from "@/components/customer/ProblemDetailsView";
import { CustomerNavbar } from "@/components/customer/CustomerNavbar";
import { InlineNearbyProsList } from "@/components/customer/InlineNearbyProsList";
import { LiveBookingTracker } from "@/components/customer/LiveBookingTracker";
import { MyBookingsSheet } from "@/components/customer/MyBookingsSheet";
import { LiquidButton } from "@/components/ui/liquid-glass-button";
import type {
  AiPhotoAnalysis,
  BookingLane,
  SamplePhotoId,
  Technician,
  Trade,
} from "@/types/kaamigo";

const NeighborhoodMap = dynamic(
  () => import("@/components/NeighborhoodMap"),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-full w-full animate-pulse items-center justify-center bg-[#ECEAE6] text-xs font-medium text-[#64606A]">
        Loading Adajan map…
      </div>
    ),
  }
);

const MIN_SCAN_ANIMATION_MS = 1000;

const DEFAULT_TRADE_TOOLS: Record<Trade, string[]> = {
  Electrical: ["Voltage Tester", "6A/16A Spares", "Insulated Pliers"],
  Plumbing: ["Pipe Wrench", "PTFE Tape", "Washer Kit"],
  "AC & Appliance": ["Clamp Meter", "Drain Flush Kit", "Fin Brush"],
};

const TRADE_SHORT_LABELS: Record<Trade, string> = {
  Electrical: "Electricians",
  Plumbing: "Plumbers",
  "AC & Appliance": "AC & Appliance",
};

type CustomerStep = "home" | "details" | "pros" | "tracking";

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}

export function CustomerExperience() {
  const { user } = useAuth();
  const rules=useServiceRules();
  const {
    technicians: allPros,
    bookings: allJobs,
    isHydrated,
    customerDraft,
    updateCustomerDraft,
    resetCustomerDraft,
    createBooking,
    cancelBookingBeforeOtp,
    completeBookingPayment,
    submitBookingRating,
  } = useKaamigoStore();

  const [step, setStep] = useState<CustomerStep>("home");
  const [place, setPlace] = useState<Place>({lat:ADAJAN_CENTER.lat,lng:ADAJAN_CENTER.lng,address:""});
  const [choosing, setChoosing] = useState(false);
  const serviceAddress = place.address;
  const bookings = useMemo(() => isHydrated ? allJobs.filter(b => getBookingPin(b.id)) : [], [allJobs, isHydrated]);
  const [preferredTechId, setPreferredTechId] = useState<string | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [isBookingsOpen, setIsBookingsOpen] = useState(false);
  const [isSubmittingBooking, setIsSubmittingBooking] = useState(false);
  const [trackedBookingId, setTrackedBookingId] = useState<string | null>(null);
  const [mobileSheetMode, setMobileSheetMode] = useState<
    "auto" | "compact" | "expanded"
  >("auto");

  const scanRequestIdRef = useRef(0);
  const lastFileNameRef = useRef<string>("");

  const activeTrackedBooking = bookings.find(b => b.id === trackedBookingId);
  const origin = useMemo(() => step === "tracking" && activeTrackedBooking ? jobPoint(activeTrackedBooking) : place, [activeTrackedBooking,step,place]);
  const technicians = useMemo(() => allPros.map(t => {
    const pro = withDistance(t,origin);
    if (t.status !== "AVAILABLE") return pro;
    if (reserved(allJobs,t.id)) return {...pro,status:"BUSY" as const};
    if (!t.verified || t.wallet_balance < rules.partnerFee || !inZone(t,rules.areaKm) || !inZone(origin,rules.areaKm)) return {...pro,status:"OFFLINE" as const};
    return pro;
  }),[allPros,allJobs,origin,rules]);

  const availableTradePros = useMemo(
    () =>
      technicians
        .filter(
          (t) =>
            t.trade === customerDraft.trade &&
            t.status === "AVAILABLE" &&
            t.distance_km <= 3.0
        )
        .sort((a, b) => a.distance_km - b.distance_km),
    [customerDraft.trade, technicians]
  );

  const selectedPro: Technician | null = useMemo(() => {
    if (preferredTechId) {
      const matched = availableTradePros.find((t) => t.id === preferredTechId);
      return matched ?? null;
    }
    return availableTradePros[0] ?? null;
  }, [availableTradePros, preferredTechId]);

  const activeWarrantyCount = useMemo(
    () =>
      bookings.filter(
        (b) => b.status === "COMPLETED" && Boolean(b.warranty_expires_at)
      ).length,
    [bookings]
  );

  const runPhotoAnalysis = useCallback(
    async (params: {
      previewUrl: string;
      rasterBase64: string | null;
      note: string;
      sampleId: SamplePhotoId | null;
      fileName?: string;
    }) => {
      const requestId = ++scanRequestIdRef.current;
      setIsAnalyzing(true);

      const fetchPromise = (async (): Promise<AiPhotoAnalysis> => {
        try {
          const res = await fetch("/api/analyze-photo", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              imageBase64: params.rasterBase64 ?? undefined,
              mimeType: params.rasterBase64 ? "image/jpeg" : undefined,
              note: params.note,
              sampleId: params.sampleId,
              fileName: params.fileName,
            }),
          });
          if (!res.ok) throw new Error(`HTTP ${res.status}`);
          const data = (await res.json()) as {
            success?: boolean;
            analysis?: AiPhotoAnalysis;
          };
          if (data.analysis) return data.analysis;
        } catch {
          // Honest offline fallback
        }

        return buildSmartFallbackAnalysis({
          sampleId: params.sampleId,
          note: params.note,
          fileName: params.fileName,
        });
      })();

      const [analysis] = await Promise.all([
        fetchPromise,
        sleep(MIN_SCAN_ANIMATION_MS),
      ]);

      if (requestId !== scanRequestIdRef.current) return;

      const shouldAutoSelectTrade =
        analysis.is_home_repair_issue &&
        !analysis.needs_manual_selection &&
        analysis.trade !== null;

      updateCustomerDraft({
        issue_photo_url: params.previewUrl,
        sample_id: params.sampleId,
        issue_note: params.note,
        ai_analysis: analysis,
        ...(shouldAutoSelectTrade && analysis.trade
          ? { trade: analysis.trade }
          : {}),
      });
      setIsAnalyzing(false);
    },
    [updateCustomerDraft]
  );

  const handleSelectServiceFromHome = useCallback(
    (trade: Trade, prefillNote?: string, lane?: BookingLane) => {
      updateCustomerDraft({
        trade,
        ...(prefillNote ? { issue_note: prefillNote } : {}),
        ...(lane
          ? {
              lane,
              scheduled_slot:
                lane === "SCHEDULED"
                  ? customerDraft.scheduled_slot ?? visitSlots(Date.now())[0]
                  : null,
            }
          : {}),
      });
      setPreferredTechId(null);
      setStep("details");
      window.scrollTo({ top: 0, behavior: "smooth" });
    },
    [customerDraft.scheduled_slot, updateCustomerDraft]
  );

  const handleSelectCameraFile = useCallback(
    async (file: File) => {
      lastFileNameRef.current = file.name;
      const compressedDataUrl = await fileToCompressedDataUrl(file);
      updateCustomerDraft({
        issue_photo_url: compressedDataUrl,
        sample_id: null,
        ai_analysis: null,
      });

      await runPhotoAnalysis({
        previewUrl: compressedDataUrl,
        rasterBase64: compressedDataUrl,
        note: customerDraft.issue_note,
        sampleId: null,
        fileName: file.name,
      });
    },
    [customerDraft.issue_note, runPhotoAnalysis, updateCustomerDraft]
  );

  const handleSelectSample = useCallback(
    async (sample: ExpoSamplePhoto) => {
      lastFileNameRef.current = `${sample.id}.svg`;
      const nextNote = customerDraft.issue_note.trim() || sample.defaultNote;

      updateCustomerDraft({
        issue_photo_url: sample.imageUrl,
        sample_id: sample.id,
        issue_note: nextNote,
        ai_analysis: null,
      });

      const rasterized = await imageUrlToJpegDataUrl(sample.imageUrl);

      await runPhotoAnalysis({
        previewUrl: sample.imageUrl,
        rasterBase64: rasterized,
        note: nextNote,
        sampleId: sample.id,
        fileName: `${sample.id}.svg`,
      });
    },
    [customerDraft.issue_note, runPhotoAnalysis, updateCustomerDraft]
  );

  const handleReanalyze = useCallback(async () => {
    if (!customerDraft.issue_photo_url) return;
    const isDataUrl = customerDraft.issue_photo_url.startsWith("data:image/");
    const rasterBase64 = isDataUrl
      ? customerDraft.issue_photo_url
      : await imageUrlToJpegDataUrl(customerDraft.issue_photo_url);

    await runPhotoAnalysis({
      previewUrl: customerDraft.issue_photo_url,
      rasterBase64,
      note: customerDraft.issue_note,
      sampleId: customerDraft.sample_id,
      fileName: lastFileNameRef.current,
    });
  }, [customerDraft, runPhotoAnalysis]);

  const handleClearPhoto = useCallback(() => {
    scanRequestIdRef.current++;
    setIsAnalyzing(false);
    updateCustomerDraft({
      issue_photo_url: null,
      sample_id: null,
      ai_analysis: null,
    });
  }, [updateCustomerDraft]);

  const handleSelectTrade = useCallback(
    (trade: Trade) => {
      updateCustomerDraft({ trade });
      setPreferredTechId(null);
    },
    [updateCustomerDraft]
  );

  const handleSelectLane = useCallback(
    (lane: BookingLane) => {
      updateCustomerDraft({
        lane,
        scheduled_slot:
          lane === "SCHEDULED"
            ? customerDraft.scheduled_slot ?? visitSlots(Date.now())[0]
            : null,
      });
    },
    [customerDraft.scheduled_slot, updateCustomerDraft]
  );

  const handleSelectSlot = useCallback(
    (slot: string) => {
      updateCustomerDraft({
        lane: "SCHEDULED",
        scheduled_slot: slot,
      });
    },
    [updateCustomerDraft]
  );

  const handleSelectPinOnMap = useCallback(
    (techId: string) => {
      setPreferredTechId(techId);
      if (step !== "pros") {
        setStep("pros");
      }
    },
    [step]
  );

  const handleSendRequestToPro = useCallback(async () => {
    if (!selectedPro || isSubmittingBooking) return;

    setIsSubmittingBooking(true);

    const hasVerifiedDiagnosis =
      customerDraft.ai_analysis !== null &&
      customerDraft.ai_analysis.is_home_repair_issue &&
      !customerDraft.ai_analysis.needs_manual_selection;

    const newBooking: RequestDetails = {
      customer_name: user?.name ?? "Customer",
      customer_address: serviceAddress.trim(),
      customer_lat: place.lat,
      customer_lng: place.lng,
      trade: customerDraft.trade,
      lane: customerDraft.lane,
      scheduled_slot:
        customerDraft.lane === "SCHEDULED"
          ? customerDraft.scheduled_slot ?? visitSlots(Date.now())[0]
          : null,
      issue_photo_url:
        customerDraft.ai_analysis?.is_home_repair_issue === false
          ? null
          : customerDraft.issue_photo_url,
      issue_note: customerDraft.issue_note,
      ai_detected_issue: hasVerifiedDiagnosis
        ? customerDraft.ai_analysis?.detected_issue ?? null
        : null,
      ai_confidence: hasVerifiedDiagnosis
        ? customerDraft.ai_analysis?.confidence ?? null
        : null,
      ai_tools_checklist:
        hasVerifiedDiagnosis &&
        (customerDraft.ai_analysis?.tools_checklist.length ?? 0) > 0
          ? customerDraft.ai_analysis!.tools_checklist
          : DEFAULT_TRADE_TOOLS[customerDraft.trade],
      technician_id: selectedPro.id,
      max_visit_fee: selectedPro.visiting_fee,
    };

    try {
      const bookingId = await createBooking(newBooking);
      setTrackedBookingId(bookingId);
      setStep("tracking");
      toast.success(`Request sent to ${selectedPro.name}`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not send your request.");
    } finally {
      setIsSubmittingBooking(false);
    }
  }, [
    place,
    createBooking,
    customerDraft,
    isSubmittingBooking,
    selectedPro,
    serviceAddress,
    user?.name,
  ]);

  const handleCancelBeforeOtp = useCallback(
    async (bookingId: string) => {
      const target = bookings.find((b) => b.id === bookingId);
      const tech = technicians.find((t) => t.id === target?.technician_id);
      try {
        await cancelBookingBeforeOtp(bookingId);
      } catch (error) {
        toast.error(error instanceof Error ? error.message : "Could not cancel the booking.");
        return;
      }
      const proLabel = tech?.name ?? "Technician";
      toast.info("Booking cancelled · ₹0 charged", {
        description: `#${bookingId} cancelled before PIN — ${proLabel} is available again.`,
      });
      setStep(serviceAddress ? "pros" : "home");
    },
    [serviceAddress,bookings, cancelBookingBeforeOtp, technicians]
  );

  const handlePayBill = useCallback(
    async (bookingId: string, method: "UPI" | "CASH") => {
      try { await completeBookingPayment(bookingId, method); }
      catch(error){toast.error(error instanceof Error ? error.message : "Could not record payment.");return;}
      playOtpSuccessChime();
      toast.success("Payment recorded · 15-day warranty active", {
        description: `Receipt #${bookingId} paid (${
          method === "CASH" ? "Cash / Direct UPI" : "UPI"
        }) and saved in Bookings.`,
      });
    },
    [completeBookingPayment]
  );

  const handleSubmitRating = useCallback(
    async (bookingId: string, rating: number, review: string) => {
      await submitBookingRating(bookingId, rating, review);
      toast.success("Thanks for rating!", {
        description: `Saved ${rating}/5 stars on booking #${bookingId}.`,
      });
    },
    [submitBookingRating]
  );

  const assignedTechId =
    step === "tracking" &&
    activeTrackedBooking &&
    activeTrackedBooking.status !== "CANCELLED"
      ? activeTrackedBooking.technician_id
      : null;

  const isUrgent = customerDraft.lane === "URGENT";

  const hasValidAttachedPhoto =
    Boolean(customerDraft.issue_photo_url) &&
    customerDraft.ai_analysis?.is_home_repair_issue !== false;

  const isMobileSheetExpanded =
    mobileSheetMode === "expanded" ||
    (mobileSheetMode === "auto" &&
      step === "tracking" &&
      (activeTrackedBooking?.status === "BILLED" ||
        activeTrackedBooking?.status === "COMPLETED"));

  return (
    <NotificationHub bookings={bookings} onBooking={id=>{setTrackedBookingId(id);setIsBookingsOpen(false);setStep("tracking");}}>
      <AnimatePresence mode="wait">
        {/* STEP 1: FRIENDLY URBAN COMPANY–STYLE HOMEPAGE */}
        {step === "home" && (
          <motion.div
            key="step-home"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
          >
            <CustomerHomeView
              technicians={technicians}
              serviceAddress={serviceAddress}
              onChangeAddress={() => setChoosing(true)}
              activeWarrantyCount={activeWarrantyCount}
              totalBookingsCount={bookings.length}
              onSelectService={handleSelectServiceFromHome}
              onOpenBookings={() => setIsBookingsOpen(true)}
            />
          </motion.div>
        )}

        {/* STEP 2: PHOTO & DESCRIPTION OF WORK / PROBLEM */}
        {step === "details" && (
          <motion.div
            key="step-details"
            initial={{ opacity: 0, x: 18 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -18 }}
            transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
          >
            <ProblemDetailsView
              selectedTrade={customerDraft.trade}
              availableCountForTrade={availableTradePros.length}
              photoUrl={customerDraft.issue_photo_url}
              sampleId={customerDraft.sample_id}
              note={customerDraft.issue_note}
              aiAnalysis={customerDraft.ai_analysis}
              isAnalyzing={isAnalyzing}
              serviceAddress={serviceAddress}
              lane={customerDraft.lane}
              scheduledSlot={customerDraft.scheduled_slot}
              activeWarrantyCount={activeWarrantyCount}
              totalBookingsCount={bookings.length}
              onBackHome={() => setStep("home")}
              onOpenBookings={() => setIsBookingsOpen(true)}
              onSelectTrade={handleSelectTrade}
              onSelectFile={(file) => void handleSelectCameraFile(file)}
              onSelectSample={(sample) => void handleSelectSample(sample)}
              onChangeNote={(note) => updateCustomerDraft({ issue_note: note })}
              onReanalyze={() => void handleReanalyze()}
              onClearPhoto={handleClearPhoto}
              onChangeAddress={() => setChoosing(true)}
              onSelectLane={handleSelectLane}
              onSelectSlot={handleSelectSlot}
              onContinueToPros={() => {
                if (!serviceAddress) return setChoosing(true);
                setPreferredTechId(availableTradePros[0]?.id ?? null);
                setStep("pros");
              }}
            />
          </motion.div>
        )}

        {/* STEPS 3 & 4: LIVE MAP + NEARBY PROS & REQUEST / LIVE TRACKING */}
        {(step === "pros" || step === "tracking") && (
          <motion.div
            key="step-map-workspace"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.22 }}
            className="relative h-[100dvh] w-full overflow-hidden bg-[#ECEAE6] text-[#121011]"
          >
            {/* Floating Frosted Apple-Glass Consumer Navbar */}
            <CustomerNavbar
              address={step === "tracking" ? activeTrackedBooking?.customer_address : serviceAddress}
              onChoose={step === "pros" ? () => setChoosing(true) : undefined}
              activeSection={isBookingsOpen ? "bookings" : "book"}
              activeWarrantyCount={activeWarrantyCount}
              totalBookingsCount={bookings.length}
              onSelectBook={() => {
                setIsBookingsOpen(false);
                setStep("home");
              }}
              onOpenBookings={() => setIsBookingsOpen(true)}
            />

            {/* Full-Bleed Live Interactive Neighborhood Map */}
            <section
              aria-label="Live neighborhood map"
              className="absolute inset-0 z-0"
            >
              <NeighborhoodMap
                origin={origin}
                technicians={technicians}
                selectedTrade={customerDraft.trade}
                highlightedTechId={selectedPro?.id ?? preferredTechId}
                activeAssignedTechId={assignedTechId}
                onSelectTechnician={handleSelectPinOnMap}
              />

              <div className="pointer-events-none absolute top-[calc(4.5rem+env(safe-area-inset-top))] left-3 z-[450] lg:hidden">
                <span className="apple-glass-pill inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-xs font-semibold text-[#121011]">
                  <span className="h-2 w-2 rounded-full bg-[#059669]" />
                  {availableTradePros.length} nearby
                </span>
              </div>
            </section>

            {/* Spring-Animated Expandable Apple Liquid Glass Floating Panel / Mobile Bottom Sheet */}
            <motion.aside
              initial={{ opacity: 0, y: 26 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ type: "spring", stiffness: 320, damping: 28 }}
              className={`apple-glass absolute inset-x-0 bottom-0 z-20 flex flex-col overflow-hidden rounded-t-[30px] transition-[height] duration-300 ease-out lg:inset-x-auto lg:top-20 lg:bottom-4 lg:left-4 lg:h-auto lg:w-[412px] lg:rounded-[28px] ${
                isMobileSheetExpanded ? "h-[84dvh]" : "h-[57dvh]"
              }`}
            >
              {/* Interactive Mobile iOS Grabber Bar (Tap to Expand / Collapse Sheet) */}
              <button
                type="button"
                onClick={() =>
                  setMobileSheetMode(
                    isMobileSheetExpanded ? "compact" : "expanded"
                  )
                }
                aria-label={
                  isMobileSheetExpanded
                    ? "Collapse sheet to view map"
                    : "Expand sheet for more space"
                }
                className="flex w-full shrink-0 flex-col items-center gap-1 pt-2.5 pb-1.5 lg:hidden"
              >
                <span className="h-1 w-11 rounded-full bg-black/22" />
                <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-[#64606A]">
                  {isMobileSheetExpanded ? (
                    <>
                      <ChevronDown className="h-3 w-3" />
                      <span>Show map</span>
                    </>
                  ) : (
                    <>
                      <ChevronUp className="h-3 w-3" />
                      <span>Expand</span>
                    </>
                  )}
                </span>
              </button>

              {/* Independently Scrollable Glass Body */}
              <main className="no-scrollbar flex-1 overflow-y-auto px-4 pt-2 pb-4 sm:px-5 lg:px-5 lg:py-4">
                {!isHydrated ? (
                  <div className="animate-pulse space-y-3.5">
                    <div className="h-6 w-40 rounded-lg bg-black/[0.06]" />
                    <div className="h-14 rounded-2xl bg-black/[0.06]" />
                    <div className="h-20 rounded-2xl bg-black/[0.06]" />
                    <div className="h-20 rounded-2xl bg-black/[0.06]" />
                  </div>
                ) : (
                  <div className="space-y-3">
                    {step === "pros" ? (
                      <>
                        {/* Step 3 Header: Back to Edit + Live Free Pill */}
                        <div className="flex items-center justify-between gap-2">
                          <motion.button
                            type="button"
                            whileTap={{ scale: 0.94 }}
                            onClick={() => setStep("details")}
                            className="inline-flex items-center gap-1 rounded-full bg-black/[0.05] px-2.5 py-1 text-xs font-semibold text-[#121011] transition hover:bg-black/[0.1]"
                          >
                            <ArrowLeft className="h-3.5 w-3.5" />
                            <span>Edit</span>
                          </motion.button>

                          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/12 px-2.5 py-1 text-[11px] font-semibold text-[#059669]">
                            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-[#059669]" />
                            {availableTradePros.length} free nearby
                          </span>
                        </div>

                        <div>
                          <h1 className="font-heading text-xl leading-tight font-extrabold tracking-tight text-[#121011]">
                            Nearby {TRADE_SHORT_LABELS[customerDraft.trade]}
                          </h1>
                        </div>

                        {/* Compact Summary Chip of Photo + Description from Step 2 */}
                        <button
                          type="button"
                          onClick={() => setStep("details")}
                          className="flex w-full items-center gap-3 rounded-2xl border border-black/[0.08] bg-white/85 p-2.5 text-left transition hover:bg-white"
                        >
                          {hasValidAttachedPhoto &&
                            customerDraft.issue_photo_url && (
                              <div className="relative h-11 w-14 shrink-0 overflow-hidden rounded-xl bg-[#121011]">
                                <Image
                                  src={customerDraft.issue_photo_url}
                                  alt="Issue photo"
                                  fill
                                  unoptimized
                                  className="object-cover"
                                />
                              </div>
                            )}
                          <div className="min-w-0 flex-1">
                            <div className="truncate text-xs font-bold text-[#121011]">
                              {customerDraft.ai_analysis
                                ?.is_home_repair_issue &&
                              customerDraft.ai_analysis.detected_issue
                                ? customerDraft.ai_analysis.detected_issue
                                : customerDraft.issue_note.trim() ||
                                  `${customerDraft.trade} repair`}
                            </div>
                            <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-[#64606A]">
                              {isUrgent ? (
                                <span className="inline-flex items-center gap-0.5 font-semibold text-[#BE1E36]">
                                  <Zap className="h-3 w-3" />
                                  Now
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-0.5 font-semibold text-[#121011]">
                                  <Calendar className="h-3 w-3" />
                                  {customerDraft.scheduled_slot ?? "Scheduled"}
                                </span>
                              )}
                              <span>·</span>
                              <span className="truncate">
                                {serviceAddress.split(",")[0]}
                              </span>
                            </div>
                          </div>
                        </button>

                        {/* Uber/Rapido Distance-Ranked Pro Rows */}
                        <InlineNearbyProsList
                          selectedTrade={customerDraft.trade}
                          technicians={technicians}
                          selectedTechId={selectedPro?.id ?? null}
                          onSelectTechnician={(id) => setPreferredTechId(id)}
                        />
                      </>
                    ) : (
                      activeTrackedBooking && (
                        <>
                        <LiveBookingTracker
                          booking={activeTrackedBooking}
                          technician={technicians.find(
                            (t) => t.id === activeTrackedBooking.technician_id
                          )}
                          onCancelBeforeOtp={(id) =>
                            void handleCancelBeforeOtp(id)
                          }
                          onPayBill={handlePayBill}
                          onSubmitRating={handleSubmitRating}
                          onStartNewBooking={() => {
                            resetCustomerDraft();
                            setPreferredTechId(null);
                            setStep("home");
                          }}
                        />
                        <BookingHelp key={activeTrackedBooking.id} booking={activeTrackedBooking}/>
                        </>
                      )
                    )}
                  </div>
                )}
              </main>

              {/* Clean Frosted Bottom CTA Dock (Step 3 — 21st.dev Liquid Glass Button) */}
              {isHydrated && step === "pros" && (
                <div className="shrink-0 border-t border-black/[0.06] bg-white/80 px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur-xl sm:px-5 lg:pb-3">
                  {selectedPro && <p className="mb-2 text-center text-[11px] text-slate-muted">₹{rules.customerFee} platform fee at checkout. After 60s or a decline, we’ll try another nearby pro at this fee or less.</p>}
                  {selectedPro ? (
                    <LiquidButton
                      key={selectedPro.id}
                      size="xl"
                      disabled={isSubmittingBooking || isAnalyzing}
                      onClick={() => void handleSendRequestToPro()}
                      className="h-12 w-full bg-white/75 px-4 font-heading text-xs font-bold text-[#121011] sm:text-sm"
                    >
                      {isSubmittingBooking
                        ? `Sending request to ${selectedPro.name}…`
                        : `${isUrgent ? "Send Request to" : "Schedule"} ${
                            selectedPro.name
                          } · ${formatINR(selectedPro.visiting_fee)}`}
                    </LiquidButton>
                  ) : (
                    <button
                      type="button"
                      disabled
                      className="flex h-12 w-full items-center justify-center rounded-2xl bg-black/[0.08] px-4 text-sm font-semibold text-[#64606A]"
                    >
                      {availableTradePros.length ? "Pro unavailable · Select another" : "No pros available"}
                    </button>
                  )}
                </div>
              )}
            </motion.aside>
          </motion.div>
        )}
      </AnimatePresence>

      {choosing && <LocationPicker initial={place} onClose={() => setChoosing(false)} onConfirm={next => {
        setPlace(next);
        setPreferredTechId(null);
      }} />}
      {/* My Bookings & Active Warranties Sheet */}
      <MyBookingsSheet
        isOpen={isBookingsOpen}
        bookings={bookings}
        technicians={technicians}
        onClose={() => setIsBookingsOpen(false)}
        onSelectBooking={(bookingId) => {
          setTrackedBookingId(bookingId);
          setIsBookingsOpen(false);
          setStep("tracking");
        }}
      />
    </NotificationHub>
  );
}
