"use client";

import { PartnerAvatar } from "@/components/partner/PartnerAvatar";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  BadgeCheck,
  ChevronDown,
  Star,
  TimerOff,
  X,
} from "lucide-react";
import { useAvailabilityEngine } from "@/hooks/useAvailabilityEngine";
import { formatINR } from "@/lib/format";
import type { Technician, Trade } from "@/types/kaamigo";

function getQuickEtaMinutes(distanceKm: number): number {
  return Math.max(6, Math.round(distanceKm * 4 + 5));
}

function formatCompactRemaining(
  expiresAtIso: string | null,
  nowMs: number
): string {
  if (!expiresAtIso) return "00:00";
  const diffMs = new Date(expiresAtIso).getTime() - nowMs;
  if (diffMs <= 0) return "00:00";

  const totalSec = Math.ceil(diffMs / 1000);
  if (totalSec < 60) {
    return `00:${String(totalSec).padStart(2, "0")}`;
  }
  const totalMin = Math.ceil(diffMs / 60000);
  const hours = Math.floor(totalMin / 60);
  const mins = totalMin % 60;
  return hours > 0 ? `${hours}h ${String(mins).padStart(2, "0")}m` : `${mins}m`;
}

interface InlineNearbyProsListProps {
  selectedTrade: Trade;
  technicians: Technician[];
  selectedTechId: string | null;
  onSelectTechnician: (techId: string) => void;
}

export function InlineNearbyProsList({
  selectedTrade,
  technicians,
  selectedTechId,
  onSelectTechnician,
}: InlineNearbyProsListProps) {
  const { nowMs, expiryToasts, recentlyExpiredIds, dismissToast } =
    useAvailabilityEngine(selectedTrade);

  const [isUnavailableExpanded, setIsUnavailableExpanded] = useState(false);
  const rowRefs = useRef<Record<string, HTMLElement | null>>({});

  useEffect(() => {
    if (!selectedTechId) return;
    const clickedTech = technicians.find((t) => t.id === selectedTechId);
    if (clickedTech && clickedTech.status !== "AVAILABLE") {
      queueMicrotask(() => setIsUnavailableExpanded(true));
    }
    const timer = window.setTimeout(() => {
      rowRefs.current[selectedTechId]?.scrollIntoView({
        behavior: "smooth",
        block: "nearest",
      });
    }, 60);
    return () => window.clearTimeout(timer);
  }, [selectedTechId, technicians]);

  useEffect(() => {
    if (recentlyExpiredIds.length > 0) {
      queueMicrotask(() => setIsUnavailableExpanded(true));
    }
  }, [recentlyExpiredIds.length]);

  const { availablePros, unavailablePros } = useMemo(() => {
    const inTrade = technicians.filter((t) => t.trade === selectedTrade);

    const available = inTrade
      .filter((t) => t.status === "AVAILABLE" && t.distance_km <= 3.0)
      .sort((a, b) => a.distance_km - b.distance_km);

    const unavailable = inTrade
      .filter((t) => t.status !== "AVAILABLE" || t.distance_km > 3.0)
      .sort((a, b) => {
        const aRecent = recentlyExpiredIds.includes(a.id) ? 0 : 1;
        const bRecent = recentlyExpiredIds.includes(b.id) ? 0 : 1;
        if (aRecent !== bRecent) return aRecent - bRecent;
        return a.distance_km - b.distance_km;
      });

    return {
      availablePros: available,
      unavailablePros: unavailable,
    };
  }, [recentlyExpiredIds, selectedTrade, technicians]);

  return (
    <section className="space-y-2.5 pt-0.5">
      {/* Live Auto-Expiry Toast */}
      <AnimatePresence>
        {expiryToasts.length > 0 && (
          <div aria-live="polite" className="space-y-1.5">
            {expiryToasts.map((toastItem) => (
              <motion.div
                key={toastItem.id}
                initial={{ opacity: 0, y: -8, scale: 0.97 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -8, scale: 0.97 }}
                className="flex items-center justify-between gap-2 rounded-2xl bg-[#121011]/94 px-3 py-2 text-white shadow-lg backdrop-blur-md"
              >
                <div className="flex items-center gap-2">
                  <TimerOff className="h-3.5 w-3.5 shrink-0 text-[#BE1E36]" />
                  <p className="text-[11px] leading-snug font-medium">
                    {toastItem.message}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => dismissToast(toastItem.id)}
                  aria-label="Dismiss notification"
                  className="rounded-md p-0.5 text-neutral-400 hover:text-white"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </motion.div>
            ))}
          </div>
        )}
      </AnimatePresence>

      {/* Uber / Rapido Spring-Animated Frosted Glass Pro Rows */}
      {availablePros.length === 0 ? (
        <div className="rounded-2xl border border-black/[0.08] bg-white/80 px-4 py-5 text-center backdrop-blur-md">
          <p className="text-xs font-semibold text-[#121011]">
            No free pros nearby right now
          </p>
          <p className="mt-0.5 text-[11px] text-[#64606A]">
            Check your location or try again when a technician is online.
          </p>
        </div>
      ) : (
        <div
          role="radiogroup"
          aria-label="Available technicians"
          className="space-y-2"
        >
          <AnimatePresence initial={false}>
            {availablePros.map((tech) => {
              const isSelected = selectedTechId === tech.id;
              const etaMins = getQuickEtaMinutes(tech.distance_km);
              const compactClock = formatCompactRemaining(
                tech.availability_expires_at,
                nowMs
              );
              const remainingMs = tech.availability_expires_at
                ? new Date(tech.availability_expires_at).getTime() - nowMs
                : 0;
              const isExpiringSoon = remainingMs > 0 && remainingMs <= 15000;

              return (
                <motion.div
                  key={tech.id}
                  layout
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.94, height: 0, marginBottom: 0 }}
                  transition={{ type: "spring", stiffness: 360, damping: 28 }}
                  whileTap={{ scale: 0.985 }}
                  ref={(el) => {
                    rowRefs.current[tech.id] = el;
                  }}
                  role="radio"
                  aria-checked={isSelected}
                  tabIndex={0}
                  onClick={() => onSelectTechnician(tech.id)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      onSelectTechnician(tech.id);
                    }
                  }}
                  className={`relative flex cursor-pointer items-center justify-between gap-3 overflow-hidden rounded-2xl px-3.5 py-3 transition-all duration-200 ${
                    isSelected
                      ? "bg-white ring-2 ring-[#121011] shadow-[0_12px_28px_rgba(18,16,17,0.10)]"
                      : "border border-black/[0.08] bg-white/82 hover:border-black/20 hover:bg-white"
                  }`}
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <div className="relative shrink-0">
                      <div
                        className={`flex h-11 w-11 items-center justify-center rounded-full font-heading text-xs font-extrabold transition ${isSelected
                          ? "bg-[#121011] text-white"
                          : "bg-[#F2EFEA] text-[#121011]"
                          }`}
                      >
                        <PartnerAvatar pro={tech} />
                      </div>
                      {tech.verified && (
                        <span
                          title="Verified Pro"
                          className="absolute -right-0.5 -bottom-0.5 flex h-4.5 w-4.5 items-center justify-center rounded-full bg-white shadow-2xs"
                        >
                          <BadgeCheck className="h-4 w-4 fill-[#059669] text-white" />
                        </span>
                      )}
                    </div>

                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="truncate font-heading text-sm font-extrabold text-[#121011]">
                          {tech.name}
                        </span>
                        <span className="inline-flex shrink-0 items-center gap-0.5 text-xs font-semibold text-[#121011]">
                          <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
                          {tech.rating ? tech.rating.toFixed(1) : "New"}
                        </span>
                      </div>

                      <div className="mt-0.5 flex items-center gap-1.5 text-xs text-[#64606A]">
                        <span className="shrink-0 whitespace-nowrap">
                          {etaMins} min · {tech.distance_km} km
                        </span>
                        <span
                          className={`inline-flex shrink-0 items-center gap-1 rounded-full px-1.5 py-0.5 font-mono text-[10px] font-semibold whitespace-nowrap tabular-nums-strict ${isExpiringSoon
                            ? "animate-pulse bg-amber-500/15 text-amber-800"
                            : "bg-emerald-500/12 text-[#059669]"
                            }`}
                        >
                          <span
                            className={`h-1.5 w-1.5 rounded-full ${isExpiringSoon ? "bg-amber-600" : "bg-[#059669]"
                              }`}
                          />
                          {compactClock}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="shrink-0 text-right">
                    <div className="font-heading text-base font-extrabold text-[#121011] tabular-nums-strict">
                      {formatINR(tech.visiting_fee)}
                    </div>
                  </div>
                </motion.div>
              );
            })}
          </AnimatePresence>
        </div>
      )}

      {/* Minimal 1-Line Collapsed Unavailable Link */}
      {unavailablePros.length > 0 && (
        <div className="pt-0.5">
          <button
            type="button"
            onClick={() => setIsUnavailableExpanded((prev) => !prev)}
            className="inline-flex items-center gap-1 text-[11px] font-medium text-[#64606A] transition hover:text-[#121011]"
          >
            <span>{unavailablePros.length} unavailable</span>
            <ChevronDown
              className={`h-3.5 w-3.5 transition-transform ${isUnavailableExpanded ? "rotate-180" : ""
                }`}
            />
          </button>

          <AnimatePresence>
            {isUnavailableExpanded && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: "auto" }}
                exit={{ opacity: 0, height: 0 }}
                className="mt-1.5 space-y-1.5 overflow-hidden"
              >
                {unavailablePros.map((pro) => {
                  const isJustExpired = recentlyExpiredIds.includes(pro.id);
                  return (
                    <div
                      key={pro.id}
                      ref={(el) => {
                        rowRefs.current[pro.id] = el;
                      }}
                      className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-xs backdrop-blur-sm ${isJustExpired
                        ? "border-[#BE1E36]/35 bg-[#FDF2F4]/90"
                        : "border-black/[0.08] bg-white/75"
                        }`}
                    >
                      <div className="min-w-0">
                        <div className="truncate font-semibold text-[#64606A] line-through">
                          {pro.name}
                        </div>
                        <div className="text-[10px] text-[#64606A]">
                          {pro.status === "BUSY"
                            ? "On active job"
                            : "2h timer expired · auto-hidden"}
                        </div>
                      </div>
                      <span
                        className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold ${pro.status === "BUSY"
                          ? "bg-amber-500/15 text-amber-800"
                          : "bg-black/[0.06] text-[#64606A]"
                          }`}
                      >
                        {pro.status === "BUSY" ? "Busy" : "Offline"}
                      </span>
                    </div>
                  );
                })}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      )}
    </section>
  );
}
