"use client";

import React, { useState } from "react";
import { motion } from "motion/react";
import { ArrowRight, Calendar, Check, Zap } from "lucide-react";
import { LiquidButton } from "@/components/ui/liquid-glass-button";
import type { BookingLane, Trade } from "@/types/kaamigo";

const DIGITS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];

/**
 * Smooth rolling vertical-slot digit ticker (NumberFlow / 21st.dev PricingInteraction style)
 * that glides digits cleanly whenever the user switches between Urgent Now and Book Later.
 */
export function RollingPrice({ amount }: { amount: number }) {
  const chars = String(amount).split("");

  return (
    <span className="inline-flex items-baseline font-heading text-xl font-extrabold text-[#121011] tabular-nums-strict">
      <span className="mr-0.5 text-base font-bold">₹</span>
      {chars.map((char, idx) => {
        const digit = Number(char);
        const placeKey = chars.length - idx;
        if (Number.isNaN(digit)) {
          return <span key={`${placeKey}-${char}`}>{char}</span>;
        }
        return (
          <span
            key={placeKey}
            className="relative inline-block h-[1.2em] overflow-hidden leading-[1.2em]"
          >
            <span className="invisible">0</span>
            <motion.span
              animate={{ y: `${-digit * 10}%` }}
              transition={{ type: "spring", stiffness: 260, damping: 26 }}
              className="absolute inset-x-0 top-0 flex flex-col"
            >
              {DIGITS.map((n) => (
                <span key={n} className="h-[1.2em] text-center">
                  {n}
                </span>
              ))}
            </motion.span>
          </span>
        );
      })}
    </span>
  );
}

interface PricingTierItem {
  trade: Trade;
  title: string;
  subtitle: string;
  urgentPrice: number;
  scheduledPrice: number;
  badge?: string;
}

const SERVICE_PRICING_TIERS: PricingTierItem[] = [
  {
    trade: "Electrical",
    title: "Electrician Visit",
    subtitle: "Switches, fans, MCB & wiring checks",
    urgentPrice: 99,
    scheduledPrice: 79,
    badge: "Popular",
  },
  {
    trade: "Plumbing",
    title: "Plumber Visit",
    subtitle: "Pipe leaks, sink traps, taps & fittings",
    urgentPrice: 99,
    scheduledPrice: 79,
  },
  {
    trade: "AC & Appliance",
    title: "AC & Appliance",
    subtitle: "Water drip, cooling check & jet wash",
    urgentPrice: 149,
    scheduledPrice: 129,
  },
];

interface PricingInteractionProps {
  freeCountByTrade: Record<Trade, number>;
  onBookTier: (trade: Trade, lane: BookingLane) => void;
}

/**
 * 21st.dev Pricing Interaction (inspired by LN's iconic pricing card) —
 * features a smooth sliding Urgent / Later segmented switch, rolling numeric
 * price counter, spring-gliding active border across radio rows, and a
 * Liquid Glass CTA button.
 */
export function PricingInteraction({
  freeCountByTrade,
  onBookTier,
}: PricingInteractionProps) {
  const [lane, setLane] = useState<BookingLane>("URGENT");
  const [selectedTrade, setSelectedTrade] = useState<Trade>("Electrical");

  const activeTier =
    SERVICE_PRICING_TIERS.find((t) => t.trade === selectedTrade) ??
    SERVICE_PRICING_TIERS[0];

  const activePrice =
    lane === "URGENT" ? activeTier.urgentPrice : activeTier.scheduledPrice;

  return (
    <div className="warm-card flex w-full flex-col gap-3.5 rounded-[28px] p-4 sm:p-5">
      {/* Top 21st.dev Sliding Toggle Pill (Urgent Now vs Book Later) */}
      <div className="relative grid grid-cols-2 rounded-full bg-[#F2EFEA] p-1">
        {(
          [
            {
              id: "URGENT",
              label: "Urgent Now",
              shortLabel: "Urgent Now",
              icon: Zap,
            },
            {
              id: "SCHEDULED",
              label: "Book Later · Save ₹20",
              shortLabel: "Later · -₹20",
              icon: Calendar,
            },
          ] as const
        ).map(({ id, label, shortLabel, icon: Icon }) => {
          const isActive = lane === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => setLane(id)}
              className={`relative z-10 flex h-10 cursor-pointer items-center justify-center gap-1.5 rounded-full px-2 text-xs font-semibold transition-colors sm:h-9 ${
                isActive ? "text-[#121011]" : "text-[#64606A] hover:text-[#121011]"
              }`}
            >
              {isActive && (
                <motion.span
                  layoutId="pricing-interaction-lane-pill"
                  transition={{ type: "spring", stiffness: 420, damping: 32 }}
                  className="absolute inset-0 -z-10 rounded-full bg-white shadow-xs"
                />
              )}
              <Icon
                className={`h-3.5 w-3.5 shrink-0 ${
                  id === "URGENT" && isActive ? "text-[#BE1E36]" : ""
                }`}
              />
              <span className="truncate sm:hidden">{shortLabel}</span>
              <span className="hidden truncate sm:inline">{label}</span>
            </button>
          );
        })}
      </div>

      {/* Radio Selectable Pricing Rows with Smooth Gliding Active Border */}
      <div
        role="radiogroup"
        aria-label="Service visit pricing"
        className="space-y-2.5"
      >
        {SERVICE_PRICING_TIERS.map((tier) => {
          const isSelected = selectedTrade === tier.trade;
          const displayPrice =
            lane === "URGENT" ? tier.urgentPrice : tier.scheduledPrice;
          const freePros = freeCountByTrade[tier.trade] ?? 0;

          return (
            <div
              key={tier.trade}
              role="radio"
              aria-checked={isSelected}
              tabIndex={0}
              onClick={() => setSelectedTrade(tier.trade)}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  setSelectedTrade(tier.trade);
                }
              }}
              className="relative flex cursor-pointer items-center justify-between gap-2.5 rounded-2xl border border-black/[0.08] bg-[#FAF8F5]/65 px-3 py-3 transition-colors hover:bg-white sm:gap-3 sm:px-4 sm:py-3.5"
            >
              {/* Signature 21st.dev Sliding Active Border Frame */}
              {isSelected && (
                <motion.div
                  layoutId="pricing-interaction-active-frame"
                  transition={{ type: "spring", stiffness: 380, damping: 30 }}
                  className="pointer-events-none absolute -inset-px rounded-2xl border-2 border-[#121011] bg-white shadow-[0_10px_24px_-12px_rgba(18,16,17,0.18)]"
                />
              )}

              <div className="relative z-10 min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="font-heading text-sm font-extrabold text-[#121011]">
                    {tier.title}
                  </span>
                  {tier.badge && (
                    <span className="rounded-full bg-[#FDF2F4] px-2 py-0.5 text-[10px] font-bold text-[#BE1E36]">
                      {tier.badge}
                    </span>
                  )}
                  {freePros > 0 && lane === "URGENT" && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#ECFDF5] px-2 py-0.5 text-[10px] font-bold text-[#059669]">
                      <span className="h-1.5 w-1.5 rounded-full bg-[#059669]" />
                      {freePros} free
                    </span>
                  )}
                </div>
                <p className="mt-0.5 truncate text-xs text-[#64606A]">
                  {tier.subtitle}
                </p>
              </div>

              <div className="relative z-10 flex shrink-0 items-center gap-3">
                <div className="text-right">
                  <RollingPrice amount={displayPrice} />
                  <div className="text-[10px] font-medium text-[#64606A]">
                    / visit
                  </div>
                </div>

                {/* Crisp Radio Indicator */}
                <span
                  className={`flex h-5.5 w-5.5 items-center justify-center rounded-full border-2 transition-colors ${
                    isSelected
                      ? "border-[#121011] bg-[#121011] text-white"
                      : "border-black/20 bg-white text-transparent"
                  }`}
                >
                  <Check className="h-3 w-3" strokeWidth={3} />
                </span>
              </div>
            </div>
          );
        })}
      </div>

      {/* 21st.dev Liquid Glass Primary Action Button */}
      <LiquidButton
        size="xl"
        onClick={() => onBookTier(selectedTrade, lane)}
        className="h-12 w-full bg-white/60 px-4 font-heading text-xs font-bold text-[#121011] sm:text-sm"
      >
        <span>
          {lane === "URGENT" ? "Continue with" : "Schedule"}{" "}
          {activeTier.title.replace(" Visit", "")} · ₹{activePrice}
        </span>
        <ArrowRight className="h-4 w-4" />
      </LiquidButton>
    </div>
  );
}
