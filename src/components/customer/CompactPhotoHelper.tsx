"use client";

import React, { useRef, useState } from "react";
import Image from "next/image";
import {
  AlertTriangle,
  Camera,
  ImagePlus,
  RefreshCw,
  Wrench,
  X,
} from "lucide-react";
import { EXPO_SAMPLE_PHOTOS, type ExpoSamplePhoto } from "@/data/expo-samples";
import type { AiPhotoAnalysis, SamplePhotoId } from "@/types/kaamigo";

interface CompactPhotoHelperProps {
  photoUrl: string | null;
  sampleId: SamplePhotoId | null;
  note: string;
  aiAnalysis: AiPhotoAnalysis | null;
  isAnalyzing: boolean;
  onSelectFile: (file: File) => void;
  onSelectSample: (sample: ExpoSamplePhoto) => void;
  onChangeNote: (note: string) => void;
  onReanalyze: () => void;
  onClearPhoto: () => void;
}

export function CompactPhotoHelper({
  photoUrl,
  sampleId,
  note,
  aiAnalysis,
  isAnalyzing,
  onSelectFile,
  onSelectSample,
  onChangeNote,
  onReanalyze,
  onClearPhoto,
}: CompactPhotoHelperProps) {
  const [isMenuOpen, setIsMenuOpen] = useState(false);

  const cameraInputRef = useRef<HTMLInputElement>(null);
  const uploadInputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      setIsMenuOpen(false);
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

  return (
    <div className="space-y-2">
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

      {!photoUrl ? (
        <div className="relative">
          {/* Minimal Frosted Glass Photo Trigger Row */}
          <div className="flex items-center justify-between gap-2 rounded-2xl border border-black/[0.08] bg-white/80 px-3 py-2 shadow-2xs backdrop-blur-md">
            <button
              type="button"
              onClick={() => uploadInputRef.current?.click()}
              className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
            >
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#F1F5F9] text-[#09090B]">
                <Camera className="h-4 w-4" />
              </span>
              <span className="truncate text-xs font-semibold text-[#09090B]">
                Add photo
              </span>
            </button>

            <div className="flex shrink-0 items-center gap-1.5">
              <button
                type="button"
                onClick={() => cameraInputRef.current?.click()}
                aria-label="Open camera"
                className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#F1F5F9] text-[#09090B] transition hover:bg-[#E2E8F0] sm:hidden"
              >
                <Camera className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setIsMenuOpen((prev) => !prev)}
                className="h-8 rounded-xl border border-black/[0.08] bg-[#F8FAFC] px-3 text-xs font-semibold text-[#09090B] transition hover:bg-[#E2E8F0]"
              >
                {isMenuOpen ? "Close" : "Upload"}
              </button>
            </div>
          </div>

          {/* Clean Floating Apple-Glass Picker Popover */}
          {isMenuOpen && (
            <div className="apple-glass animate-slide-up-fade mt-2 rounded-2xl p-2.5 text-[#09090B]">
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() => cameraInputRef.current?.click()}
                  className="flex h-9 items-center justify-center gap-1.5 rounded-xl bg-[#09090B] text-xs font-semibold text-white hover:bg-[#27272A]"
                >
                  <Camera className="h-3.5 w-3.5" />
                  Camera
                </button>
                <button
                  type="button"
                  onClick={() => uploadInputRef.current?.click()}
                  className="flex h-9 items-center justify-center gap-1.5 rounded-xl border border-black/[0.08] bg-[#F1F5F9] text-xs font-semibold text-[#09090B] hover:bg-[#E2E8F0]"
                >
                  <ImagePlus className="h-3.5 w-3.5" />
                  Library
                </button>
              </div>

              <div className="mt-2 grid grid-cols-3 gap-1.5">
                {EXPO_SAMPLE_PHOTOS.map((sample) => (
                  <button
                    key={sample.id}
                    type="button"
                    onClick={() => {
                      setIsMenuOpen(false);
                      onSelectSample(sample);
                    }}
                    className={`group overflow-hidden rounded-xl border bg-white text-left transition ${sampleId === sample.id
                      ? "border-[#09090B] ring-1 ring-[#09090B]"
                      : "border-black/10 hover:border-black/30"
                      }`}
                  >
                    <div className="relative aspect-[16/10] w-full bg-neutral-100">
                      <Image
                        src={sample.imageUrl}
                        alt={sample.label}
                        fill
                        loading="eager"
                        unoptimized
                        className="object-cover transition group-hover:scale-105"
                      />
                    </div>
                    <span className="block truncate px-1.5 py-1 text-[10px] font-semibold text-[#09090B]">
                      {sample.label}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      ) : (
        /* Compact Frosted Horizontal Preview Chip */
        <div
          className={`animate-slide-up-fade rounded-2xl border p-2.5 backdrop-blur-md transition ${isNotRepairIssue
            ? "border-amber-300 bg-amber-50/95"
            : "border-black/[0.08] bg-white/90 shadow-xs"
            }`}
        >
          <div className="flex items-start gap-2.5">
            <div className="relative h-14 w-18 shrink-0 overflow-hidden rounded-xl bg-[#09090B]">
              <Image
                src={photoUrl}
                alt="Attached photo"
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
                    <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#09090B]">
                      <RefreshCw className="h-3.5 w-3.5 animate-spin text-[#059669]" />
                      <span>Checking photo…</span>
                    </div>
                  )}

                  {isNotRepairIssue && (
                    <div>
                      <div className="flex items-center gap-1 text-xs font-semibold text-amber-900">
                        <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-[#D97706]" />
                        <span>Not a repair issue</span>
                      </div>
                      <p className="mt-0.5 text-[11px] leading-snug text-amber-900/90">
                        {aiAnalysis.message}
                      </p>
                    </div>
                  )}

                  {isManualAttached && (
                    <p className="text-xs font-medium leading-snug text-[#09090B]">
                      Photo attached — select service above
                    </p>
                  )}

                  {isDiagnosedIssue && (
                    <div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="truncate text-xs font-bold text-[#09090B]">
                          {aiAnalysis.detected_issue}
                        </span>
                        {aiAnalysis.trade && (
                          <span className="rounded-full bg-emerald-500/12 px-2 py-0.5 text-[10px] font-semibold text-[#059669]">
                            {aiAnalysis.trade}
                          </span>
                        )}
                      </div>

                      {aiAnalysis.tools_checklist.length > 0 && (
                        <div className="mt-1.5 flex flex-wrap items-center gap-1">
                          <Wrench className="h-2.5 w-2.5 text-[#52525B]" />
                          {aiAnalysis.tools_checklist.map((tool) => (
                            <span
                              key={tool}
                              className="rounded-md bg-[#F1F5F9] px-1.5 py-0.5 text-[10px] font-medium text-[#09090B]"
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
                  className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-black/[0.06] text-[#52525B] hover:bg-black/[0.12] hover:text-[#09090B]"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </div>

          {isDiagnosedIssue && aiAnalysis.safety_tip && (
            <p className="mt-2 flex items-center gap-1.5 border-t border-black/[0.06] pt-1.5 text-[11px] text-[#52525B]">
              <AlertTriangle className="h-3 w-3 shrink-0 text-[#D97706]" />
              <span className="truncate">{aiAnalysis.safety_tip}</span>
            </p>
          )}

          {isManualAttached && (
            <div className="mt-2 flex items-center gap-1.5 border-t border-black/[0.06] pt-2">
              <input
                type="text"
                value={note}
                onChange={(e) => onChangeNote(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && note.trim()) {
                    e.preventDefault();
                    onReanalyze();
                  }
                }}
                placeholder="Add note (optional)"
                className="h-8 min-w-0 flex-1 rounded-xl border border-black/[0.08] bg-[#F1F5F9] px-2.5 text-[11px] text-[#09090B] placeholder:text-[#52525B]/75 focus:bg-white focus:ring-1 focus:ring-[#09090B] focus:outline-none"
              />
              {note.trim().length > 2 && (
                <button
                  type="button"
                  onClick={onReanalyze}
                  className="h-8 rounded-xl bg-[#09090B] px-2.5 text-[11px] font-semibold text-white"
                >
                  Match
                </button>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
