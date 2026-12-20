"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { AnimatePresence, motion } from "motion/react";
import {
  ArrowRight,
  ArrowUpRight,
  Calendar,
  Camera,
  ChevronDown,
  Home,
  MapPin,
  Receipt,
  Search,
  ShieldCheck,
  Sparkles,
  Star,
  Wrench,
  X,
  Zap,
} from "lucide-react";
import { useDebounce } from "@/hooks/useDebounce";
import { useRotatingPlaceholder } from "@/hooks/useTypingPlaceholder";
import { TextReveal } from "@/components/prestigeui/text-reveal";
import { RotatingWords } from "@/components/prestigeui/rotating-words";
import { InfiniteMarquee } from "@/components/prestigeui/infinite-marquee";
import { MembershipCard } from "@/components/prestigeui/membership-card";
import { AnimatedShinyText } from "@/components/ui/animated-shiny-text";
import { SpotlightCard } from "@/components/ui/spotlight-card";
import { LiquidButton } from "@/components/ui/liquid-glass-button";
import { PricingInteraction } from "@/components/ui/pricing-interaction";
import { UserAccountMenu } from "@/components/auth/UserAccountMenu";
import { useAuth } from "@/lib/auth-context";
import type { BookingLane, Technician, Trade } from "@/types/kaamigo";

const NEIGHBOR_REVIEWS = [
  {
    name: "Priya S.",
    area: "Green City",
    pro: "Ramesh Patel",
    quote: "Fixed burnt 6A switchboard in 20 mins — carried exact spares from my photo.",
  },
  {
    name: "Amit P.",
    area: "Honey Park",
    pro: "Mahesh Solanki",
    quote: "Stopped under-sink pipe leak with original hardware shop bill attached.",
  },
  {
    name: "Neha M.",
    area: "LP Savani Rd",
    pro: "Farhan Ansari",
    quote: "Split AC stopped dripping immediately. Transparent ₹149 visit, 15-day shield.",
  },
  {
    name: "Kunal D.",
    area: "Pal Gam",
    pro: "Imran Shaikh",
    quote: "Arrived in 10 mins, zero commission cut — paid directly via UPI.",
  },
] as const;

const HERO_ROLES = ["electricians", "plumbers", "AC technicians"];

const SEARCH_HINTS = [
  "burnt switchboard",
  "leaking sink pipe",
  "AC water dripping",
  "ceiling fan repair",
  "tap & mixer leak",
] as const;

interface QuickRepairItem {
  id: string;
  label: string;
  sublabel: string;
  trade: Trade;
  prefillNote: string;
  iconSrc: string;
  tileBg: string;
}

const POPULAR_REPAIRS: QuickRepairItem[] = [
  {
    id: "switch-socket",
    label: "Switch & Socket",
    sublabel: "Spark or loose",
    trade: "Electrical",
    prefillNote: "Switchboard / socket sparked or stopped working",
    iconSrc: "/icons/switchboard-3d.jpg",
    tileBg: "bg-[#F8FAFC]",
  },
  {
    id: "tap-mixer",
    label: "Tap & Mixer",
    sublabel: "Drip or install",
    trade: "Plumbing",
    prefillNote: "Bathroom or kitchen tap dripping and needs repair",
    iconSrc: "/icons/tap-sink-3d.jpg",
    tileBg: "bg-[#F8FAFC]",
  },
  {
    id: "ac-drip",
    label: "AC Water Drip",
    sublabel: "Leak or cooling",
    trade: "AC & Appliance",
    prefillNote: "Split AC indoor unit dripping water",
    iconSrc: "/icons/ac-appliance-3d.jpg",
    tileBg: "bg-[#F0FDFA]",
  },
  {
    id: "fan-light",
    label: "Fan & Lights",
    sublabel: "Regulator or bulb",
    trade: "Electrical",
    prefillNote: "Ceiling fan not spinning or light repair",
    iconSrc: "/icons/fan-light-3d.jpg",
    tileBg: "bg-[#F8FAFC]",
  },
  {
    id: "pipe-leak",
    label: "Sink & Pipe",
    sublabel: "Under-sink leak",
    trade: "Plumbing",
    prefillNote: "Water leaking from pipe under the sink",
    iconSrc: "/icons/plumber-3d.jpg",
    tileBg: "bg-[#F0F9FF]",
  },
  {
    id: "mcb-trip",
    label: "MCB & Power",
    sublabel: "Urgent trip fix",
    trade: "Electrical",
    prefillNote: "Room MCB keeps tripping when appliance turns on",
    iconSrc: "/icons/electrician-3d.jpg",
    tileBg: "bg-[#FFF7ED]",
  },
];

interface PrimaryServiceConfig {
  trade: Trade;
  title: string;
  subtitle: string;
  price: string;
  iconSrc: string;
  artBg: string;
  accentDot: string;
  keywords: string[];
}

const PRIMARY_SERVICES: PrimaryServiceConfig[] = [
  {
    trade: "Electrical",
    title: "Electrician",
    subtitle: "Switches, fans, wiring, MCB",
    price: "₹99",
    iconSrc: "/icons/electrician-3d.jpg",
    artBg: "bg-[#FFF7ED]",
    accentDot: "bg-amber-500",
    keywords: [
      "electrician",
      "electrical",
      "switch",
      "socket",
      "fan",
      "mcb",
      "wiring",
      "light",
      "spark",
      "inverter",
    ],
  },
  {
    trade: "Plumbing",
    title: "Plumber",
    subtitle: "Leaks, taps, sink, bathroom",
    price: "₹99",
    iconSrc: "/icons/plumber-3d.jpg",
    artBg: "bg-[#F0F9FF]",
    accentDot: "bg-sky-500",
    keywords: [
      "plumber",
      "plumbing",
      "pipe",
      "leak",
      "tap",
      "sink",
      "bathroom",
      "drain",
      "toilet",
      "water",
    ],
  },
  {
    trade: "AC & Appliance",
    title: "AC & Appliance",
    subtitle: "AC drip, cooling, jet wash",
    price: "₹149",
    iconSrc: "/icons/ac-appliance-3d.jpg",
    artBg: "bg-[#F0FDFA]",
    accentDot: "bg-teal-500",
    keywords: [
      "ac",
      "appliance",
      "cooling",
      "drip",
      "air conditioner",
      "fridge",
      "geyser",
      "washing",
      "gas",
    ],
  },
];

const RotatingSearchHint = React.memo(function RotatingSearchHint() {
  const rotatingHint = useRotatingPlaceholder(SEARCH_HINTS, 2600, true);
  return (
    <div className="pointer-events-none absolute inset-0 flex items-center overflow-hidden text-sm text-[#64606A]">
      <span className="mr-1 shrink-0">Search for</span>
      <span
        key={rotatingHint}
        className="animate-slide-up-fade truncate font-semibold text-[#121011]/75"
      >
        &lsquo;{rotatingHint}&rsquo;
      </span>
    </div>
  );
});

const PrimaryServiceCard = React.memo(function PrimaryServiceCard({
  service,
  freeCount,
  onSelect,
}: {
  service: PrimaryServiceConfig;
  freeCount: number;
  index: number;
  onSelect: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onSelect}
      className="warm-card group relative flex cursor-pointer flex-col overflow-hidden rounded-[22px] text-left transition-transform duration-150 hover:-translate-y-1 hover:border-[#121011]/25 active:scale-[0.98] sm:rounded-[28px]"
    >
      {/* Clean Executive Top Accent Hairline (Expands Smoothly on Hover) */}
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute inset-x-0 top-0 z-20 h-[2.5px] origin-center scale-x-0 transition-transform duration-300 ease-out group-hover:scale-x-100 ${service.accentDot}`}
      />
      {/* Tactile 3D Studio Render Header */}
      <div
        className={`relative flex h-24 w-full items-center justify-center overflow-hidden ${service.artBg} px-2 pt-2 sm:h-36 sm:px-4 sm:pt-3`}
      >
        <div className="relative h-18 w-18 transition-transform duration-200 ease-out group-hover:-translate-y-1 group-hover:scale-105 sm:h-28 sm:w-28">
          <Image
            src={service.iconSrc}
            alt={service.title}
            fill
            sizes="(max-width: 640px) 76px, 128px"
            priority
            className="object-contain"
          />
        </div>

        {/* Live Availability Pill Floating Over Art */}
        <span
          className={`absolute top-1.5 right-1.5 inline-flex items-center gap-1 rounded-full px-1.5 py-0.5 text-[9px] font-bold shadow-xs sm:top-3 sm:right-3 sm:gap-1.5 sm:px-2.5 sm:py-1 sm:text-[11px] ${
            freeCount > 0
              ? "bg-white/95 text-[#059669]"
              : "bg-white/90 text-[#64606A]"
          }`}
        >
          <span
            className={`h-1.5 w-1.5 rounded-full ${
              freeCount > 0 ? "bg-[#059669]" : "bg-neutral-400"
            }`}
          />
          <span className="sm:hidden">
            {freeCount > 0 ? `${freeCount} free` : "Slot"}
          </span>
          <span className="hidden sm:inline">
            {freeCount > 0 ? `${freeCount} free now` : "Schedule"}
          </span>
        </span>
      </div>

      {/* Crisp Copy & Upfront Starting Price */}
      <div className="flex flex-1 flex-col justify-between p-2.5 sm:p-4.5">
        <div>
          <h3 className="font-heading text-[13px] leading-tight font-extrabold tracking-tight text-[#121011] sm:text-lg">
            {service.title}
          </h3>
          <p className="mt-0.5 hidden text-xs text-[#64606A] sm:block">
            {service.subtitle}
          </p>
        </div>

        <div className="mt-2 flex items-center justify-between border-t border-black/[0.06] pt-2 sm:mt-4 sm:pt-3">
          <div>
            <span className="hidden text-[10px] font-semibold tracking-wide text-[#64606A] uppercase sm:inline">
              Starts at
            </span>
            <div className="font-heading text-sm leading-tight font-extrabold text-[#121011] tabular-nums-strict sm:text-base">
              {service.price}
              <span className="ml-0.5 font-sans text-[10px] font-medium text-[#64606A] sm:hidden">
                /visit
              </span>
            </div>
          </div>

          <span className="hidden h-9 w-9 items-center justify-center rounded-full bg-[#F7F5F2] text-[#121011] transition group-hover:bg-[#121011] group-hover:text-white sm:inline-flex">
            <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
          </span>
        </div>
      </div>
    </button>
  );
});

const QuickRepairTile = React.memo(function QuickRepairTile({
  item,
  onSelect,
}: {
  item: QuickRepairItem;
  index: number;
  onSelect: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onSelect}
      className="group flex flex-col items-center text-center transition-transform duration-150 hover:-translate-y-0.5 active:scale-[0.96]"
    >
      <SpotlightCard
        spotlightColor="rgba(190, 30, 54, 0.10)"
        className={`relative flex aspect-square w-full items-center justify-center overflow-hidden rounded-[22px] border border-black/[0.06] ${item.tileBg} p-2.5 shadow-[0_6px_18px_-10px_rgba(18,16,17,0.12)] transition group-hover:border-black/20 group-hover:shadow-[0_14px_28px_-12px_rgba(18,16,17,0.18)]`}
      >
        <div className="relative h-full w-full transition-transform duration-200 group-hover:scale-105">
          <Image
            src={item.iconSrc}
            alt={item.label}
            fill
            sizes="112px"
            className="object-contain"
          />
        </div>
      </SpotlightCard>
      <span className="mt-2 text-xs leading-tight font-bold text-[#121011]">
        {item.label}
      </span>
      <span className="mt-0.5 hidden text-[10px] text-[#64606A] sm:block">
        {item.sublabel}
      </span>
    </button>
  );
});

interface CustomerHomeViewProps {
  technicians: Technician[];
  serviceAddress: string;
  onChangeAddress: (address: string) => void;
  activeWarrantyCount: number;
  totalBookingsCount: number;
  onSelectService: (
    trade: Trade,
    prefillNote?: string,
    lane?: BookingLane
  ) => void;
  onOpenBookings: () => void;
}

export function CustomerHomeView({
  technicians,
  serviceAddress,
  onChangeAddress,
  activeWarrantyCount,
  totalBookingsCount,
  onSelectService,
  onOpenBookings,
}: CustomerHomeViewProps) {
  const { user, openAuthModal } = useAuth();
  const [searchQuery, setSearchQuery] = useState("");
  const [isSearchFocused, setIsSearchFocused] = useState(false);
  const [isEditingAddress, setIsEditingAddress] = useState(false);

  const heroGreeting = user
    ? `Hi ${user.firstName}, what can we fix today?`
    : "Hi there, what can we fix today?";

  const debouncedQuery = useDebounce(searchQuery, 120);

  const freeCountByTrade = useMemo(() => {
    const counts: Record<Trade, number> = {
      Electrical: 0,
      Plumbing: 0,
      "AC & Appliance": 0,
    };
    for (const tech of technicians) {
      if (tech.status === "AVAILABLE" && tech.distance_km <= 3.0) {
        counts[tech.trade] = (counts[tech.trade] ?? 0) + 1;
      }
    }
    return counts;
  }, [technicians]);

  const totalFreePros =
    freeCountByTrade.Electrical +
    freeCountByTrade.Plumbing +
    freeCountByTrade["AC & Appliance"];

  const trimmedQuery = debouncedQuery.trim().toLowerCase();

  const searchMatches = useMemo(() => {
    if (!trimmedQuery) return [];
    const repairHits = POPULAR_REPAIRS.filter(
      (item) =>
        item.label.toLowerCase().includes(trimmedQuery) ||
        item.sublabel.toLowerCase().includes(trimmedQuery) ||
        item.prefillNote.toLowerCase().includes(trimmedQuery) ||
        item.trade.toLowerCase().includes(trimmedQuery)
    );

    if (repairHits.length > 0) return repairHits;

    const tradeHits = PRIMARY_SERVICES.filter(
      (svc) =>
        svc.title.toLowerCase().includes(trimmedQuery) ||
        svc.subtitle.toLowerCase().includes(trimmedQuery) ||
        svc.keywords.some((kw) => kw.includes(trimmedQuery))
    );

    return tradeHits.map<QuickRepairItem>((svc) => ({
      id: `svc-${svc.trade}`,
      label: svc.title,
      sublabel: svc.subtitle,
      trade: svc.trade,
      prefillNote: debouncedQuery.trim(),
      iconSrc: svc.iconSrc,
      tileBg: svc.artBg,
    }));
  }, [debouncedQuery, trimmedQuery]);

  const societyTitle = serviceAddress.split(",")[1]?.trim() || "Green City";

  return (
    <div className="min-h-[100dvh] bg-[#FAF8F5] pb-[calc(5.75rem+env(safe-area-inset-bottom))] text-[#121011] sm:pb-14">
      {/* 1. EDITORIAL HERO BAND WITH LIVE KAAMIGO TECHNICIANS PHOTO */}
      <header className="bg-kaamigo-hero dark relative rounded-b-[32px] text-white shadow-[0_24px_60px_-18px_rgba(48,10,18,0.52)] sm:rounded-b-[38px]">
        {/* Desktop & Tablet Seamless Right-Anchored Hero Photo Layer */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 hidden overflow-hidden rounded-b-[32px] sm:rounded-b-[38px] md:block"
        >
          <div className="relative mx-auto h-full max-w-[1440px]">
            <div
              className="absolute inset-y-0 right-0 w-[82%] lg:w-[75%] xl:w-[72%]"
              style={{
                maskImage:
                  "linear-gradient(to right, transparent 0%, rgba(0,0,0,0.55) 16%, black 34%, black 100%)",
                WebkitMaskImage:
                  "linear-gradient(to right, transparent 0%, rgba(0,0,0,0.55) 16%, black 34%, black 100%)",
              }}
            >
              <Image
                src="/images/kaamigo-hero-pros.jpg"
                alt=""
                fill
                priority
                sizes="(min-width: 1280px) 1040px, (min-width: 768px) 82vw, 100vw"
                className="object-cover object-[100%_16%]"
              />
              {/* Soft Left Text-Readability Wash Over the Photo's Built-In Burgundy Fade */}
              <div
                className="absolute inset-0"
                style={{
                  background:
                    "linear-gradient(90deg, rgba(78,16,27,0.72) 0%, rgba(78,16,27,0.34) 30%, rgba(78,16,27,0) 56%)",
                }}
              />
              {/* Top Scrim for Razor-Sharp Navbar Pill Readability */}
              <div
                className="absolute inset-x-0 top-0 h-24"
                style={{
                  background:
                    "linear-gradient(180deg, rgba(44,8,15,0.58) 0%, rgba(44,8,15,0.18) 56%, rgba(44,8,15,0) 100%)",
                }}
              />
              {/* Subtle Bottom Grounding Vignette */}
              <div
                className="absolute inset-x-0 bottom-0 h-24"
                style={{
                  background:
                    "linear-gradient(0deg, rgba(44,8,15,0.52) 0%, rgba(44,8,15,0.14) 55%, rgba(44,8,15,0) 100%)",
                }}
              />
              {/* Subtle Lower-Right Corner Studio Vignette */}
              <div
                className="absolute right-0 bottom-0 h-24 w-28"
                style={{
                  background:
                    "radial-gradient(circle at 100% 100%, rgba(28,8,12,0.88) 0%, rgba(28,8,12,0.45) 45%, transparent 72%)",
                }}
              />
            </div>
          </div>
        </div>

        <div className="relative z-10 mx-auto max-w-6xl px-4 pt-[max(0.875rem,env(safe-area-inset-top))] pb-0 sm:px-6 sm:pt-4 md:min-h-[452px] md:pb-8 lg:min-h-[484px] lg:px-8 lg:pt-5 lg:pb-10">
          {/* Top Society Location & Quick Controls */}
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="flex items-center gap-2.5">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-white font-heading text-sm font-extrabold tracking-tighter text-[#BE1E36] shadow-md">
                  K
                </span>
                <button
                  type="button"
                  onClick={() => setIsEditingAddress((prev) => !prev)}
                  className="group flex min-w-0 items-center gap-1 text-left"
                >
                  <span className="truncate font-heading text-base font-extrabold tracking-tight text-white drop-shadow-xs sm:text-lg">
                    {societyTitle}
                  </span>
                  <ChevronDown className="h-4 w-4 shrink-0 text-white/80 transition group-hover:text-white" />
                </button>
              </div>
              <p className="mt-0.5 flex items-center gap-1 pl-10.5 text-xs text-rose-100/85">
                <MapPin className="h-3 w-3 shrink-0 text-rose-200" />
                <span className="truncate">{serviceAddress}</span>
              </p>
            </div>

            <div className="flex shrink-0 items-center gap-2">
              <LiquidButton
                size="sm"
                onClick={onOpenBookings}
                className="hidden h-10 rounded-full bg-black/30 px-4 text-xs font-semibold text-white backdrop-blur-md hover:bg-black/45 sm:inline-flex"
              >
                <Receipt className="h-3.5 w-3.5" />
                <span>Bookings</span>
                {(activeWarrantyCount > 0 || totalBookingsCount > 0) && (
                  <span className="h-2 w-2 rounded-full bg-[#34D399]" />
                )}
              </LiquidButton>

              <Link
                href="/partner"
                target="_blank"
                rel="noopener noreferrer"
                className="hidden md:inline-flex"
              >
                <LiquidButton
                  size="sm"
                  type="button"
                  className="h-10 rounded-full bg-black/30 px-4 text-xs font-semibold text-white backdrop-blur-md hover:bg-black/45"
                >
                  <span>Partner App</span>
                  <ArrowUpRight className="h-3.5 w-3.5 text-white/85" />
                </LiquidButton>
              </Link>

              <UserAccountMenu
                variant="hero"
                onOpenBookings={onOpenBookings}
              />
            </div>
          </div>

          {/* Left Hero Editorial Column (Leaves Right Side Unobstructed for the 3 Kaamigo Pros) */}
          <div className="md:max-w-[52%] lg:max-w-[49%]">
            {/* Inline Address Editor */}
            <AnimatePresence>
              {isEditingAddress && (
                <motion.div
                  initial={{ opacity: 0, height: 0, marginTop: 0 }}
                  animate={{ opacity: 1, height: "auto", marginTop: 12 }}
                  exit={{ opacity: 0, height: 0, marginTop: 0 }}
                  className="overflow-hidden"
                >
                  <div className="flex items-center gap-2 rounded-2xl border border-white/25 bg-black/35 p-2 backdrop-blur-md">
                    <MapPin className="ml-1.5 h-4 w-4 shrink-0 text-rose-200" />
                    <input
                      type="text"
                      aria-label="Edit home address"
                      value={serviceAddress}
                      onChange={(e) => onChangeAddress(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") setIsEditingAddress(false);
                      }}
                      className="h-9 min-w-0 flex-1 bg-transparent text-base font-semibold text-white placeholder:text-white/60 focus:outline-none sm:h-8 sm:text-xs"
                      placeholder="Enter your society or street address"
                    />
                    <button
                      type="button"
                      onClick={() => setIsEditingAddress(false)}
                      className="h-8 rounded-xl bg-white px-3 text-xs font-bold text-[#121011]"
                    >
                      Save
                    </button>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Live Active Pros Pill */}
            <div className="mt-3.5 sm:mt-5 md:mt-8">
              <span className="inline-flex items-center gap-2 rounded-full border border-emerald-300/30 bg-emerald-950/55 px-3 py-1 text-[11px] font-semibold text-emerald-100 sm:text-xs md:bg-emerald-400/15 md:backdrop-blur-md">
                <span className="h-2 w-2 rounded-full bg-[#34D399]" />
                <AnimatedShinyText className="text-emerald-100">
                  {totalFreePros} verified pros active within 3 km
                </AnimatedShinyText>
              </span>
            </div>

            {/* Editorial Warm Greeting */}
            <div className="mt-2.5 sm:mt-3">
              <TextReveal
                key={heroGreeting}
                as="h1"
                text={heroGreeting}
                className="font-heading text-[24px] leading-[1.12] font-extrabold tracking-tight text-white drop-shadow-xs sm:text-4xl lg:text-[42px]"
              />
              <p className="mt-1.5 text-xs text-rose-100/90 sm:mt-2 sm:text-sm">
                Verified neighborhood{" "}
                <RotatingWords
                  words={HERO_ROLES}
                  interval={2800}
                  className="font-bold text-amber-200"
                />{" "}
                right around Adajan.
              </p>
            </div>

            {/* Prominent White Pill Search Bar with Isolated Rotating Hints */}
            <div className="relative mt-3.5 sm:mt-5">
              <div
                className={`relative flex h-12 items-center gap-2.5 rounded-full bg-white px-4 text-[#121011] shadow-[0_14px_30px_-10px_rgba(0,0,0,0.38)] transition-shadow duration-200 sm:h-13.5 sm:gap-3 sm:px-4.5 ${
                  isSearchFocused
                    ? "ring-4 ring-white/35"
                    : "hover:shadow-[0_20px_42px_-10px_rgba(0,0,0,0.48)]"
                }`}
              >
                <Search className="h-4.5 w-4.5 shrink-0 text-[#64606A]" />

                <div className="relative flex h-full min-w-0 flex-1 items-center">
                  <input
                    type="text"
                    aria-label="Search for a home repair service"
                    value={searchQuery}
                    onFocus={() => setIsSearchFocused(true)}
                    onBlur={() => setIsSearchFocused(false)}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && searchMatches.length > 0) {
                        const top = searchMatches[0];
                        onSelectService(top.trade, top.prefillNote);
                      }
                    }}
                    className="relative z-10 h-full w-full bg-transparent text-base font-medium text-[#121011] focus:outline-none sm:text-sm"
                  />

                  {/* Isolated Rotating Placeholder (Zero Full-Page Re-Renders) */}
                  {!searchQuery && <RotatingSearchHint />}
                </div>

                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery("")}
                    aria-label="Clear search"
                    className="flex h-7 w-7 items-center justify-center rounded-full bg-[#F7F5F2] text-[#64606A] hover:text-[#121011]"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>

              {/* Instant Search Results Glass Popover */}
              <AnimatePresence>
                {trimmedQuery && (
                  <motion.div
                    initial={{ opacity: 0, y: -6, scale: 0.99 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: -6, scale: 0.99 }}
                    transition={{ duration: 0.18 }}
                    className="apple-glass absolute inset-x-0 top-15.5 z-40 rounded-[26px] p-2 text-[#121011]"
                  >
                    {searchMatches.length > 0 ? (
                      <div className="space-y-1">
                        {searchMatches.map((match) => (
                          <button
                            key={match.id}
                            type="button"
                            onClick={() =>
                              onSelectService(match.trade, match.prefillNote)
                            }
                            className="flex w-full items-center justify-between gap-3 rounded-2xl px-3 py-2 text-left transition hover:bg-black/[0.04]"
                          >
                            <div className="flex min-w-0 items-center gap-3">
                              <div
                                className={`relative h-10 w-10 shrink-0 overflow-hidden rounded-xl border border-black/[0.06] ${match.tileBg} p-1`}
                              >
                                <Image
                                  src={match.iconSrc}
                                  alt={match.label}
                                  fill
                                  sizes="40px"
                                  className="object-contain p-0.5"
                                />
                              </div>
                              <div className="min-w-0">
                                <div className="truncate text-xs font-bold text-[#121011]">
                                  {match.label}
                                </div>
                                <div className="truncate text-[11px] text-[#64606A]">
                                  {match.trade} · {match.sublabel}
                                </div>
                              </div>
                            </div>
                            <ArrowRight className="h-4 w-4 shrink-0 text-[#64606A]" />
                          </button>
                        ))}
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() =>
                          onSelectService("Electrical", debouncedQuery.trim())
                        }
                        className="flex w-full items-center justify-between rounded-2xl px-3.5 py-2.5 text-left text-xs font-semibold text-[#121011] hover:bg-black/[0.04]"
                      >
                        <span>
                          Continue with &ldquo;{debouncedQuery.trim()}&rdquo;
                        </span>
                        <ArrowRight className="h-4 w-4 text-[#64606A]" />
                      </button>
                    )}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* Compact Promise & Quick-Action Strip (Desktop & Tablet Left Column) */}
            <div className="mt-5 hidden flex-wrap gap-2 md:flex">
              {[
                {
                  title: "10-Min Urgent",
                  icon: Zap,
                  tint: "bg-amber-300/20 text-amber-200",
                  trade: "Electrical" as Trade,
                  lane: "URGENT" as BookingLane,
                },
                {
                  title: "Photo Helper",
                  icon: Camera,
                  tint: "bg-sky-300/20 text-sky-200",
                  trade: "Electrical" as Trade,
                  lane: "URGENT" as BookingLane,
                },
                {
                  title: "15-Day Shield",
                  icon: ShieldCheck,
                  tint: "bg-emerald-300/20 text-emerald-200",
                  trade: "Plumbing" as Trade,
                  lane: "URGENT" as BookingLane,
                },
                {
                  title: "Book a Slot",
                  icon: Calendar,
                  tint: "bg-white/20 text-white",
                  trade: "AC & Appliance" as Trade,
                  lane: "SCHEDULED" as BookingLane,
                },
              ].map((pill) => {
                const Icon = pill.icon;
                return (
                  <motion.button
                    key={pill.title}
                    type="button"
                    whileHover={{ y: -1 }}
                    whileTap={{ scale: 0.96 }}
                    onClick={() => onSelectService(pill.trade, undefined, pill.lane)}
                    className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-white/18 bg-black/22 px-3.5 py-2 text-xs font-semibold text-white backdrop-blur-md transition hover:border-white/30 hover:bg-black/35"
                  >
                    <span
                      className={`flex h-5.5 w-5.5 items-center justify-center rounded-full ${pill.tint}`}
                    >
                      <Icon className="h-3 w-3" />
                    </span>
                    <span>{pill.title}</span>
                  </motion.button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Mobile Seamless Visual Showcase Band (All 3 Pros Uncropped Below Search) */}
        <div className="relative mt-2.5 h-[176px] w-full overflow-hidden rounded-b-[32px] sm:h-[235px] sm:rounded-b-[38px] md:hidden">
          <div
            className="absolute inset-0"
            style={{
              maskImage:
                "linear-gradient(to bottom, transparent 0%, rgba(0,0,0,0.7) 14%, black 26%, black 100%)",
              WebkitMaskImage:
                "linear-gradient(to bottom, transparent 0%, rgba(0,0,0,0.7) 14%, black 26%, black 100%)",
            }}
          >
            <Image
              src="/images/kaamigo-hero-pros.jpg"
              alt="Verified Kaamigo technicians in Adajan, Surat"
              fill
              priority
              sizes="100vw"
              className="object-cover object-[100%_14%]"
            />
          </div>
          {/* Left Feather Framing Stacked Quick Action Pills in the Burgundy Left Space */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 left-0 w-[46%]"
            style={{
              background:
                "linear-gradient(90deg, rgba(78,16,27,0.88) 0%, rgba(78,16,27,0.48) 62%, rgba(78,16,27,0) 100%)",
            }}
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute right-0 bottom-0 h-16 w-20"
            style={{
              background:
                "radial-gradient(circle at 100% 100%, rgba(28,8,12,0.88) 0%, rgba(28,8,12,0.4) 48%, transparent 72%)",
            }}
          />
          <div className="relative z-10 flex h-full flex-col justify-end gap-2 px-4 pb-4">
            <button
              type="button"
              onClick={() => onSelectService("Electrical", undefined, "URGENT")}
              className="inline-flex w-fit items-center gap-2 rounded-full border border-white/20 bg-black/55 px-3 py-1.5 text-[11px] font-semibold text-white"
            >
              <Zap className="h-3.5 w-3.5 text-amber-300" />
              <span>10-Min Urgent</span>
            </button>
            <button
              type="button"
              onClick={() => onSelectService("Plumbing", undefined, "URGENT")}
              className="inline-flex w-fit items-center gap-2 rounded-full border border-white/20 bg-black/55 px-3 py-1.5 text-[11px] font-semibold text-white"
            >
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-300" />
              <span>15-Day Shield</span>
            </button>
          </div>
        </div>
      </header>

      {/* 2. MAIN WARM CONSUMER CATALOG */}
      <main className="mx-auto max-w-6xl space-y-7 px-4 pt-5 sm:space-y-9 sm:px-6 sm:pt-7 lg:px-8">
        {/* Primary 3D Studio Service Cards (3-Up Above-The-Fold Grid on Mobile & Desktop) */}
        <section>
          <div className="flex items-baseline justify-between">
            <div>
              <h2 className="font-heading text-lg font-extrabold tracking-tight text-[#121011] sm:text-2xl">
                Choose a service
              </h2>
            </div>
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#64606A]">
              <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
              4.9 avg in Adajan
            </span>
          </div>

          <div className="mt-3 grid grid-cols-3 gap-2.5 sm:mt-4 sm:gap-4">
            {PRIMARY_SERVICES.map((svc, idx) => (
              <PrimaryServiceCard
                key={svc.trade}
                service={svc}
                freeCount={freeCountByTrade[svc.trade]}
                index={idx}
                onSelect={() => onSelectService(svc.trade)}
              />
            ))}
          </div>
        </section>

        {/* Urban Company–Style 3D Tile Grid: Most Booked Repairs */}
        <section>
          <div className="flex items-baseline justify-between">
            <h2 className="font-heading text-xl font-extrabold tracking-tight text-[#121011] sm:text-2xl">
              Most booked in Adajan
            </h2>
            <span className="text-xs font-medium text-[#64606A]">
              Tap to describe &amp; book
            </span>
          </div>

          <div className="mt-4 grid grid-cols-3 gap-3 sm:grid-cols-6 sm:gap-4">
            {POPULAR_REPAIRS.map((item, idx) => (
              <QuickRepairTile
                key={item.id}
                item={item}
                index={idx}
                onSelect={() => onSelectService(item.trade, item.prefillNote)}
              />
            ))}
          </div>
        </section>

        {/* 21st.dev Pricing Interaction + Prestige UI 3D Warranty Shield Showcase */}
        <section className="grid items-start gap-6 lg:grid-cols-12">
          <div className="space-y-3 lg:col-span-6">
            <div className="flex items-baseline justify-between">
              <h2 className="font-heading text-xl font-extrabold tracking-tight text-[#121011] sm:text-2xl">
                Transparent visit pricing
              </h2>
              <span className="text-xs font-medium text-[#64606A]">
                0% cut on labor
              </span>
            </div>

            <PricingInteraction
              freeCountByTrade={freeCountByTrade}
              onBookTier={(trade, lane) =>
                onSelectService(trade, undefined, lane)
              }
            />
          </div>

          <div className="space-y-4 lg:col-span-6 lg:pt-10">
            <div className="flex justify-center lg:justify-start">
              <MembershipCard
                tone="graphite"
                tier="15-Day Warranty Shield"
                number="0% CUT"
                name="Adajan Verified Homes"
                since="1–3 km Zone"
                brand={
                  <span className="inline-flex items-center gap-2 font-heading font-extrabold">
                    <span className="flex h-6 w-6 items-center justify-center rounded-md bg-[#BE1E36] text-xs font-black text-white">
                      K
                    </span>
                    <span>Kaamigo Shield</span>
                  </span>
                }
                className="w-full max-w-[420px]"
              />
            </div>

            <div className="grid grid-cols-3 gap-2 sm:gap-3">
              <SpotlightCard
                spotlightColor="rgba(217, 119, 6, 0.06)"
                className="warm-card rounded-[18px] p-3 transition-transform duration-200 hover:-translate-y-0.5 sm:rounded-[22px] sm:p-4"
              >
                <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#FFF7ED] text-amber-700 sm:h-9.5 sm:w-9.5">
                  <Camera className="h-4 w-4 sm:h-4.5 sm:w-4.5" />
                </span>
                <h4 className="mt-2 text-[11px] font-extrabold text-[#121011] sm:mt-2.5 sm:text-xs">
                  Photo first
                </h4>
                <p className="mt-0.5 text-[10px] leading-snug text-[#64606A] sm:mt-1 sm:text-[11px] sm:leading-relaxed">
                  Exact spares on visit one.
                </p>
              </SpotlightCard>

              <SpotlightCard
                spotlightColor="rgba(5, 150, 105, 0.06)"
                className="warm-card rounded-[18px] p-3 transition-transform duration-200 hover:-translate-y-0.5 sm:rounded-[22px] sm:p-4"
              >
                <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#ECFDF5] text-[#059669] sm:h-9.5 sm:w-9.5">
                  <ShieldCheck className="h-4 w-4 sm:h-4.5 sm:w-4.5" />
                </span>
                <h4 className="mt-2 text-[11px] font-extrabold text-[#121011] sm:mt-2.5 sm:text-xs">
                  15-day shield
                </h4>
                <p className="mt-0.5 text-[10px] leading-snug text-[#64606A] sm:mt-1 sm:text-[11px] sm:leading-relaxed">
                  Free rework via door PIN.
                </p>
              </SpotlightCard>

              <SpotlightCard
                spotlightColor="rgba(2, 132, 199, 0.06)"
                className="warm-card rounded-[18px] p-3 transition-transform duration-200 hover:-translate-y-0.5 sm:rounded-[22px] sm:p-4"
              >
                <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#F0F9FF] text-sky-700 sm:h-9.5 sm:w-9.5">
                  <Receipt className="h-4 w-4 sm:h-4.5 sm:w-4.5" />
                </span>
                <h4 className="mt-2 text-[11px] font-extrabold text-[#121011] sm:mt-2.5 sm:text-xs">
                  Original MRP
                </h4>
                <p className="mt-0.5 text-[10px] leading-snug text-[#64606A] sm:mt-1 sm:text-[11px] sm:leading-relaxed">
                  Shop receipt on your bill.
                </p>
              </SpotlightCard>
            </div>
          </div>
        </section>

        {/* Prestige UI Infinite Marquee: Live Adajan Neighbor Reviews */}
        <section className="space-y-3">
          <div className="flex items-baseline justify-between">
            <h2 className="font-heading text-lg font-extrabold tracking-tight text-[#121011] sm:text-xl">
              Loved by Adajan homes
            </h2>
            <span className="inline-flex items-center gap-1 text-xs font-medium text-[#64606A]">
              <Sparkles className="h-3.5 w-3.5 text-[#BE1E36]" />
              Verified bookings
            </span>
          </div>

          {/* Native Thumb-Swipe Carousel on Mobile (Zero Background GPU Drain) */}
          <div className="no-scrollbar -mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 py-1 sm:hidden">
            {NEIGHBOR_REVIEWS.map((review) => (
              <div
                key={review.name}
                className="warm-card w-[264px] shrink-0 snap-start rounded-2xl p-4"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="truncate text-xs font-extrabold text-[#121011]">
                      {review.name}{" "}
                      <span className="font-medium text-[#64606A]">
                        · {review.area}
                      </span>
                    </div>
                    <div className="text-[11px] font-medium text-[#059669]">
                      Pro: {review.pro}
                    </div>
                  </div>
                  <span className="inline-flex shrink-0 items-center gap-0.5 rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-bold text-amber-700">
                    <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
                    5.0
                  </span>
                </div>
                <p className="mt-2.5 text-xs leading-relaxed text-[#27242A]">
                  &ldquo;{review.quote}&rdquo;
                </p>
              </div>
            ))}
          </div>

          {/* Smooth Infinite Marquee on Desktop */}
          <div className="hidden sm:block">
            <InfiniteMarquee duration={34} gap="0.875rem" className="py-1">
              {NEIGHBOR_REVIEWS.map((review) => (
                <div
                  key={review.name}
                  className="warm-card w-[272px] shrink-0 rounded-2xl p-4"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="truncate text-xs font-extrabold text-[#121011]">
                        {review.name}{" "}
                        <span className="font-medium text-[#64606A]">
                          · {review.area}
                        </span>
                      </div>
                      <div className="text-[11px] font-medium text-[#059669]">
                        Pro: {review.pro}
                      </div>
                    </div>
                    <span className="inline-flex shrink-0 items-center gap-0.5 rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-bold text-amber-700">
                      <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
                      5.0
                    </span>
                  </div>
                  <p className="mt-2.5 text-xs leading-relaxed text-[#27242A]">
                    &ldquo;{review.quote}&rdquo;
                  </p>
                </div>
              ))}
            </InfiniteMarquee>
          </div>
        </section>
      </main>

      {/* Mobile Frosted Apple-Glass Bottom Navigation Bar with Safe Area Inset */}
      <nav
        aria-label="Mobile navigation"
        className="apple-glass fixed inset-x-0 bottom-0 z-40 flex items-center justify-around border-x-0 border-b-0 px-2 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] sm:hidden"
      >
        <button
          type="button"
          className="flex min-w-[64px] flex-col items-center gap-0.5 py-1 text-[#BE1E36]"
        >
          <Home className="h-5 w-5" />
          <span className="text-[10px] font-bold">Home</span>
        </button>

        <button
          type="button"
          onClick={onOpenBookings}
          className="relative flex min-w-[64px] flex-col items-center gap-0.5 py-1 text-[#64606A] hover:text-[#121011]"
        >
          <Receipt className="h-5 w-5" />
          <span className="text-[10px] font-semibold">Bookings</span>
          {(activeWarrantyCount > 0 || totalBookingsCount > 0) && (
            <span className="absolute top-0.5 right-4 h-2 w-2 rounded-full bg-[#059669]" />
          )}
        </button>

        <Link
          href="/partner"
          target="_blank"
          rel="noopener noreferrer"
          className="flex min-w-[64px] flex-col items-center gap-0.5 py-1 text-[#64606A] hover:text-[#121011]"
        >
          <Wrench className="h-5 w-5" />
          <span className="text-[10px] font-semibold">Partner</span>
        </Link>

        <button
          type="button"
          onClick={() => (user ? onOpenBookings() : openAuthModal("login"))}
          className="flex min-w-[64px] flex-col items-center gap-0.5 py-1 text-[#64606A] hover:text-[#121011]"
        >
          {user?.avatarUrl ? (
            <span className="relative h-5 w-5 overflow-hidden rounded-full ring-1 ring-black/15">
              <Image
                src={user.avatarUrl}
                alt={user.name}
                fill
                sizes="20px"
                className="object-cover"
              />
            </span>
          ) : (
            <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#121011] text-[10px] font-extrabold text-white">
              {user ? user.firstName[0]?.toUpperCase() : "G"}
            </span>
          )}
          <span className="text-[10px] font-semibold">
            {user ? user.firstName : "Sign in"}
          </span>
        </button>
      </nav>
    </div>
  );
}
