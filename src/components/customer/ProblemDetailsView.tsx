"use client";
import {AlertBell} from "@/components/Notifications";

import React, { useRef } from "react";
import Image from "next/image";
import { AnimatePresence, motion } from "motion/react";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Calendar,
  MapPin,
  Receipt,
  RefreshCw,
  Wrench,
  X,
  Zap,
} from "lucide-react";
import {
  EXPO_SAMPLE_PHOTOS,
  type ExpoSamplePhoto,
} from "@/data/expo-samples";
import { visitSlots } from "@/lib/dispatch";
import { useKaamigoClock } from "@/lib/store";
import { TextReveal } from "@/components/prestigeui/text-reveal";
import { FileUploadDropzone } from "@/components/ui/file-upload-dropzone";
import { LiquidButton } from "@/components/ui/liquid-glass-button";
import { UserAccountMenu } from "@/components/auth/UserAccountMenu";
import type {
  AiPhotoAnalysis,
  BookingLane,
  SamplePhotoId,
  Trade,
} from "@/types/kaamigo";

const TRADE_OPTIONS: Array<{
  trade: Trade;
  label: string;
  price: string;
  iconSrc: string;
}> = [
  {
    trade: "Electrical",
    label: "Electrician",
    price: "₹99",
    iconSrc: "/icons/electrician-3d.jpg",
  },
  {
    trade: "Plumbing",
    label: "Plumber",
    price: "₹99",
    iconSrc: "/icons/plumber-3d.jpg",
  },
  {
    trade: "AC & Appliance",
    label: "AC & App.",
    price: "₹149",
    iconSrc: "/icons/ac-appliance-3d.jpg",
  },
];

const QUICK_ISSUE_CHIPS: Record<Trade, string[]> = {
  Electrical: [
    "Switch sparked & stopped working",
    "Ceiling fan not spinning",
    "MCB keeps tripping",
    "Install new socket / light",
  ],
  Plumbing: [
    "Pipe leaking under sink",
    "Tap dripping continuously",
    "Drain blocked in kitchen",
    "Flush tank / mixer repair",
  ],
  "AC & Appliance": [
    "AC indoor unit dripping water",
    "AC running but not cooling",
    "Regular AC jet service",
    "Strange noise from unit",
  ],
};

const TRADE_PLURAL: Record<Trade, string> = {
  Electrical: "Electricians",
  Plumbing: "Plumbers",
  "AC & Appliance": "AC Pros",
};

interface ProblemDetailsViewProps {
  selectedTrade: Trade;
  availableCountForTrade: number;
  photoUrl: string | null;
  sampleId: SamplePhotoId | null;
  note: string;
  aiAnalysis: AiPhotoAnalysis | null;
  isAnalyzing: boolean;
  serviceAddress: string;
  lane: BookingLane;
  scheduledSlot: string | null;
  activeWarrantyCount: number;
  totalBookingsCount: number;
  onBackHome: () => void;
  onOpenBookings: () => void;
  onSelectTrade: (trade: Trade) => void;
  onSelectFile: (file: File) => void;
  onSelectSample: (sample: ExpoSamplePhoto) => void;
  onChangeNote: (note: string) => void;
  onReanalyze: () => void;
  onClearPhoto: () => void;
  onChangeAddress: () => void;
  onSelectLane: (lane: BookingLane) => void;
  onSelectSlot: (slot: string) => void;
  onContinueToPros: () => void;
}

export function ProblemDetailsView({
  selectedTrade,
  availableCountForTrade,
  photoUrl,
  sampleId,
  note,
  aiAnalysis,
  isAnalyzing,
  serviceAddress,
  lane,
  scheduledSlot,
  activeWarrantyCount,
  totalBookingsCount,
  onBackHome,
  onOpenBookings,
  onSelectTrade,
  onSelectFile,
  onSelectSample,
  onChangeNote,
  onReanalyze,
  onClearPhoto,
  onChangeAddress,
  onSelectLane,
  onSelectSlot,
  onContinueToPros,
}: ProblemDetailsViewProps) {
  const now = useKaamigoClock();
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const uploadInputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      onSelectFile(file);
    }
    event.target.value = "";
  };

  const isNotRepairIssue =
    !isAnalyzing &&
    aiAnalysis !== null &&
    aiAnalysis.is_home_repair_issue === false;

  const isManualAttached =
    !isAnalyzing &&
    aiAnalysis !== null &&
    aiAnalysis.is_home_repair_issue === true &&
    aiAnalysis.needs_manual_selection === true;

  const isDiagnosedIssue =
    !isAnalyzing &&
    aiAnalysis !== null &&
    aiAnalysis.is_home_repair_issue === true &&
    !aiAnalysis.needs_manual_selection &&
    Boolean(aiAnalysis.detected_issue);

  const isUrgent = lane === "URGENT";

  return (
    <div className="min-h-[100dvh] bg-[#FAF8F5] pb-[calc(6.5rem+env(safe-area-inset-bottom))] text-[#121011]">
      <input
        ref={cameraInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        onChange={handleFileChange}
        className="hidden"
      />
      <input
        ref={uploadInputRef}
        type="file"
        accept="image/*"
        onChange={handleFileChange}
        className="hidden"
      />

      {/* Sticky Frosted Top Step Bar */}
      <header className="apple-glass sticky top-0 z-40 border-x-0 border-t-0 pt-[env(safe-area-inset-top)]">
        <div className="mx-auto flex h-15 max-w-2xl items-center justify-between gap-2 px-3.5 sm:gap-3 sm:px-6">
          <LiquidButton
            size="sm"
            onClick={onBackHome}
            className="h-9 bg-white/65 px-3 text-xs font-semibold text-[#121011] sm:px-3.5"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Services</span>
          </LiquidButton>

          {/* Compact Progress Dots */}
          <div className="hidden items-center gap-2 text-xs font-semibold text-[#64606A] min-[420px]:flex">
            <span className="flex items-center gap-1">
              <span className="h-1.5 w-1.5 rounded-full bg-[#059669]" />
              <span className="h-1.5 w-5 rounded-full bg-[#121011]" />
              <span className="h-1.5 w-1.5 rounded-full bg-black/15" />
            </span>
            <span className="hidden sm:inline">Step 2 of 3</span>
          </div>

          <div className="flex items-center gap-2">
          <AlertBell />
            <button
              type="button"
              onClick={onOpenBookings}
              className="relative inline-flex h-9 items-center gap-1.5 rounded-full border border-black/[0.08] bg-white px-3 text-xs font-semibold text-[#121011]"
            >
              <Receipt className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Bookings</span>
              {(activeWarrantyCount > 0 || totalBookingsCount > 0) && (
                <span className="h-2 w-2 rounded-full bg-[#059669]" />
              )}
            </button>
            <UserAccountMenu
              variant="light"
              onOpenBookings={onOpenBookings}
            />
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-2xl space-y-5 px-4 pt-6 sm:px-6">
        {/* Heading + Spring-Gliding 3D Service Switcher */}
        <section className="space-y-3.5">
          <div>
            <TextReveal
              as="h1"
              text="Tell us what needs fixing"
              className="font-heading text-2xl leading-tight font-extrabold tracking-tight text-[#121011] sm:text-3xl"
            />
            <p className="mt-1 text-xs text-[#64606A] sm:text-sm">
              Share a photo and a short note so your pro brings the right tools.
            </p>
          </div>

          <div
            role="radiogroup"
            aria-label="Selected service"
            className="grid grid-cols-3 gap-2 rounded-2xl border border-black/[0.07] bg-white p-1.5 shadow-xs"
          >
            {TRADE_OPTIONS.map(({ trade, label, price, iconSrc }) => {
              const active = selectedTrade === trade;
              return (
                <button
                  key={trade}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => onSelectTrade(trade)}
                  className={`relative flex items-center justify-center gap-1.5 rounded-xl px-2 py-2.5 text-[11px] font-bold transition sm:gap-2 sm:px-2.5 sm:py-2 sm:text-xs ${
                    active ? "text-white" : "text-[#121011] hover:bg-black/[0.03]"
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="details-trade-pill"
                      transition={{
                        type: "spring",
                        stiffness: 420,
                        damping: 32,
                      }}
                      className="absolute inset-0 rounded-xl bg-[#121011] shadow-sm"
                    />
                  )}
                  <span className="relative z-10 flex items-center gap-2">
                    <span className="relative h-5 w-5 shrink-0 overflow-hidden rounded-md bg-white">
                      <Image
                        src={iconSrc}
                        alt={label}
                        fill
                        sizes="20px"
                        className="object-contain"
                      />
                    </span>
                    <span className="truncate">{label}</span>
                    <span
                      className={`hidden text-[11px] font-medium sm:inline ${
                        active ? "text-white/75" : "text-[#64606A]"
                      }`}
                    >
                      {price}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        {/* 1. Photo of the Problem */}
        <section className="warm-card rounded-[28px] p-5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-heading text-sm font-extrabold text-[#121011]">
              1. Photo of the problem
            </h2>
            <span className="rounded-full bg-[#F7F5F2] px-2.5 py-0.5 text-[11px] font-medium text-[#64606A]">
              Optional
            </span>
          </div>

          <AnimatePresence mode="wait">
            {!photoUrl ? (
              <motion.div
                key="upload-zone"
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                className="mt-3.5 space-y-3.5"
              >
                <FileUploadDropzone
                  onSelectFile={onSelectFile}
                  onTriggerCamera={() => cameraInputRef.current?.click()}
                  onTriggerUpload={() => uploadInputRef.current?.click()}
                />

                <div>
                  <p className="text-[11px] font-medium text-[#64606A]">
                    Or pick a common issue photo:
                  </p>
                  <div className="mt-2 grid grid-cols-3 gap-2.5">
                    {EXPO_SAMPLE_PHOTOS.map((sample) => (
                      <motion.button
                        key={sample.id}
                        type="button"
                        whileHover={{ y: -2 }}
                        whileTap={{ scale: 0.97 }}
                        onClick={() => onSelectSample(sample)}
                        className={`group overflow-hidden rounded-2xl border bg-white text-left transition ${
                          sampleId === sample.id
                            ? "border-[#121011] ring-1 ring-[#121011]"
                            : "border-black/[0.08] hover:border-black/25"
                        }`}
                      >
                        <div className="relative aspect-[16/10] w-full bg-[#F7F5F2]">
                          <Image
                            src={sample.imageUrl}
                            alt={sample.label}
                            fill
                            loading="eager"
                            unoptimized
                            className="object-cover transition group-hover:scale-105"
                          />
                        </div>
                        <span className="block truncate px-2.5 py-1.5 text-[11px] font-semibold text-[#121011]">
                          {sample.label}
                        </span>
                      </motion.button>
                    ))}
                  </div>
                </div>
              </motion.div>
            ) : (
              <motion.div
                key="photo-preview"
                initial={{ opacity: 0, scale: 0.98 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.98 }}
                className={`mt-3.5 rounded-2xl border p-3.5 transition ${
                  isNotRepairIssue
                    ? "border-amber-300 bg-amber-50/90"
                    : "border-black/[0.08] bg-[#FAF8F5]"
                }`}
              >
                <div className="flex items-start gap-3">
                  <div className="relative h-18 w-24 shrink-0 overflow-hidden rounded-xl bg-[#121011]">
                    <Image
                      src={photoUrl}
                      alt="Problem photo"
                      fill
                      unoptimized
                      className={`object-cover ${isAnalyzing ? "opacity-75" : ""}`}
                    />
                    {isAnalyzing && (
                      <div className="animate-ai-scan pointer-events-none absolute inset-x-1 h-0.5 bg-[#34D399]" />
                    )}
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        {isAnalyzing && (
                          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#121011]">
                            <RefreshCw className="h-3.5 w-3.5 animate-spin text-[#059669]" />
                            <span>Analyzing photo…</span>
                          </div>
                        )}

                        {isNotRepairIssue && (
                          <div>
                            <div className="flex items-center gap-1 text-xs font-bold text-amber-900">
                              <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-[#D97706]" />
                              <span>Not a repair issue</span>
                            </div>
                            <p className="mt-0.5 text-[11px] leading-snug text-amber-900/90">
                              {aiAnalysis.message}
                            </p>
                          </div>
                        )}

                        {isManualAttached && (
                          <div className="space-y-1.5">
                            <p className="text-xs font-semibold text-[#121011]">
                              Photo attached for your technician
                            </p>
                            <p className="text-[11px] text-[#64606A]">
                              Describe the issue below or tap Match once you add
                              a note.
                            </p>
                            {note.trim().length > 2 && (
                              <button
                                type="button"
                                onClick={onReanalyze}
                                className="inline-flex h-7 items-center rounded-lg bg-[#121011] px-2.5 text-[11px] font-semibold text-white"
                              >
                                Match with note
                              </button>
                            )}
                          </div>
                        )}

                        {isDiagnosedIssue && (
                          <div>
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="text-xs font-bold text-[#121011]">
                                {aiAnalysis.detected_issue}
                              </span>
                              {aiAnalysis.trade && (
                                <span className="rounded-full bg-emerald-500/12 px-2 py-0.5 text-[10px] font-bold text-[#059669]">
                                  {aiAnalysis.trade}
                                </span>
                              )}
                            </div>

                            {aiAnalysis.tools_checklist.length > 0 && (
                              <div className="mt-1.5 flex flex-wrap items-center gap-1">
                                <Wrench className="h-3 w-3 text-[#64606A]" />
                                {aiAnalysis.tools_checklist.map((tool) => (
                                  <span
                                    key={tool}
                                    className="rounded-md bg-white px-2 py-0.5 text-[10px] font-medium text-[#121011] ring-1 ring-black/[0.07]"
                                  >
                                    {tool}
                                  </span>
                                ))}
                              </div>
                            )}
                          </div>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={onClearPhoto}
                        aria-label="Remove photo"
                        className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-black/[0.06] text-[#64606A] hover:bg-black/[0.12] hover:text-[#121011]"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </div>

                {isDiagnosedIssue && aiAnalysis.safety_tip && (
                  <p className="mt-2.5 flex items-center gap-1.5 border-t border-black/[0.06] pt-2 text-[11px] text-[#64606A]">
                    <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-[#D97706]" />
                    <span>{aiAnalysis.safety_tip}</span>
                  </p>
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </section>

        {/* 2. Description of the Work / Problem */}
        <section className="warm-card rounded-[28px] p-5">
          <label
            htmlFor="problem-description"
            className="block font-heading text-sm font-extrabold text-[#121011]"
          >
            2. Describe the work or problem
          </label>

          <textarea
            id="problem-description"
            rows={3}
            value={note}
            onChange={(e) => onChangeNote(e.target.value)}
            placeholder={`Tell your ${selectedTrade.toLowerCase()} pro what happened (e.g., bedroom switch sparked and stopped working)…`}
            className="mt-3 w-full resize-none rounded-2xl border border-black/[0.08] bg-[#FAF8F5] p-3.5 text-base text-[#121011] placeholder:text-[#64606A] focus:border-[#121011]/40 focus:bg-white focus:ring-2 focus:ring-[#121011]/10 focus:outline-none sm:text-sm"
          />

          <div className="mt-3 flex flex-wrap gap-1.5">
            {QUICK_ISSUE_CHIPS[selectedTrade].map((chip) => {
              const isActive = note.trim() === chip;
              return (
                <motion.button
                  key={chip}
                  type="button"
                  whileTap={{ scale: 0.95 }}
                  onClick={() => onChangeNote(chip)}
                  className={`rounded-full px-3 py-1.5 text-[11px] font-semibold transition ${
                    isActive
                      ? "bg-[#121011] text-white shadow-xs"
                      : "bg-[#F7F5F2] text-[#27242A] hover:bg-[#EAE5DF]"
                  }`}
                >
                  {chip}
                </motion.button>
              );
            })}
          </div>
        </section>

        {/* 3. When & Where with Spring-Sliding Toggle */}
        <section className="warm-card space-y-3.5 rounded-[28px] p-5">
          <h2 className="font-heading text-sm font-extrabold text-[#121011]">
            3. When &amp; where
          </h2>

          <button type="button" onClick={onChangeAddress} className="flex min-h-12 w-full items-center gap-2.5 rounded-2xl border border-slate-border bg-surface-warm px-3.5 py-3 text-left text-sm font-semibold">
            <MapPin className="size-4 shrink-0 text-crimson" />
            <span className="min-w-0 flex-1 break-words">{serviceAddress || "Choose your service address"}</span>
            <span className="text-xs font-bold text-crimson">{serviceAddress ? "Change" : "GPS / map"}</span>
          </button>

          <div className="grid grid-cols-2 gap-1 rounded-2xl border border-black/[0.06] bg-[#F2EFEA] p-1">
            {(
              [
                { id: "URGENT", label: "Urgent Now", icon: Zap },
                { id: "SCHEDULED", label: "Schedule Later", icon: Calendar },
              ] as const
            ).map(({ id, label, icon: Icon }) => {
              const active = lane === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => onSelectLane(id)}
                  className={`relative flex h-9.5 items-center justify-center gap-1.5 rounded-xl text-xs font-semibold transition ${
                    active ? "text-[#121011]" : "text-[#64606A] hover:text-[#121011]"
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="details-lane-pill"
                      transition={{
                        type: "spring",
                        stiffness: 420,
                        damping: 32,
                      }}
                      className="absolute inset-0 rounded-xl bg-white shadow-xs"
                    />
                  )}
                  <span className="relative z-10 inline-flex items-center gap-1.5">
                    <Icon
                      className={`h-3.5 w-3.5 ${
                        id === "URGENT" && active
                          ? "text-[#BE1E36]"
                          : active
                          ? "text-[#121011]"
                          : "text-[#64606A]"
                      }`}
                    />
                    <span>{label}</span>
                  </span>
                </button>
              );
            })}
          </div>

          <AnimatePresence>
            {!isUrgent && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: "auto" }}
                exit={{ opacity: 0, height: 0 }}
                className="overflow-hidden"
              >
                <div className="no-scrollbar flex gap-1.5 overflow-x-auto pt-1 pb-0.5">
                  {visitSlots(now).map((slot) => {
                    const active = scheduledSlot === slot;
                    return (
                      <button
                        key={slot}
                        type="button"
                        onClick={() => onSelectSlot(slot)}
                        className={`shrink-0 rounded-full px-3.5 py-1.5 text-[11px] font-semibold transition ${
                          active
                            ? "bg-[#121011] text-white"
                            : "border border-black/[0.1] bg-[#FAF8F5] text-[#121011] hover:bg-[#EAE5DF]"
                        }`}
                      >
                        {slot}
                      </button>
                    );
                  })}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </section>
      </main>

      {/* Fixed Frosted Bottom Action Dock (21st.dev Liquid Glass Button) */}
      <div className="apple-glass fixed inset-x-0 bottom-0 z-30 border-x-0 border-b-0 px-4 pt-3 pb-[max(0.875rem,env(safe-area-inset-bottom))]">
        <div className="mx-auto max-w-2xl">
          <LiquidButton
            size="xl"
            disabled={isAnalyzing}
            onClick={onContinueToPros}
            className="h-13 w-full bg-white/70 font-heading text-sm font-bold text-[#121011]"
          >
            <span>
              {isAnalyzing
                ? "Checking your photo…"
                : !serviceAddress ? "Choose service location" : availableCountForTrade > 0
                ? `See ${availableCountForTrade} Nearby ${TRADE_PLURAL[selectedTrade]}`
                : `See Nearby ${TRADE_PLURAL[selectedTrade]}`}
            </span>
            {!isAnalyzing && <ArrowRight className="h-4 w-4" />}
          </LiquidButton>
        </div>
      </div>
    </div>
  );
}
