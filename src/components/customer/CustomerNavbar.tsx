"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ArrowUpRight, Check, ChevronDown, MapPin } from "lucide-react";
import { TubelightNav } from "@/components/ui/tubelight-navbar";

interface CustomerNavbarProps {
  activeSection: "book" | "bookings";
  activeWarrantyCount: number;
  totalBookingsCount: number;
  onSelectBook: () => void;
  onOpenBookings: () => void;
}

export function CustomerNavbar({
  activeSection,
  activeWarrantyCount,
  totalBookingsCount,
  onSelectBook,
  onOpenBookings,
}: CustomerNavbarProps) {
  const [isLocationOpen, setIsLocationOpen] = useState(false);

  return (
    <header className="pointer-events-none fixed inset-x-0 top-3 z-50 px-3 lg:px-4">
      <div className="flex items-center justify-between gap-2.5">
        {/* Left: Floating Frosted Apple Glass Brand + Nav Capsule */}
        <div className="apple-glass-pill pointer-events-auto flex h-12 items-center gap-1 rounded-full py-1.5 pr-2 pl-2 text-[#09090B]">
          <button
            type="button"
            onClick={onSelectBook}
            className="flex items-center gap-2 rounded-full pr-2.5 pl-1 text-left focus:outline-none"
          >
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#BE1E36] font-heading text-xs font-black tracking-tighter text-white shadow-xs">
              K
            </span>
            <span className="font-heading text-base font-extrabold tracking-tight text-[#09090B]">
              Kaamigo
            </span>
          </button>

          <div className="hidden border-l border-black/10 pl-2 sm:block">
            <TubelightNav
              activeId={activeSection}
              layoutId="customer-navbar-tubelight"
              items={[
                {
                  id: "book",
                  label: "Book",
                  onClick: onSelectBook,
                },
                {
                  id: "bookings",
                  label: "Bookings",
                  badgeDot: activeWarrantyCount > 0 || totalBookingsCount > 0,
                  onClick: onOpenBookings,
                },
              ]}
            />
          </div>
        </div>

        {/* Right: Floating Frosted Glass Capsules (Location + Partner + Avatar) */}
        <div className="pointer-events-auto flex items-center gap-2">
          <div className="relative">
            <button
              type="button"
              onClick={() => setIsLocationOpen((prev) => !prev)}
              className="apple-glass-pill flex h-11 items-center gap-1.5 rounded-full px-3.5 text-xs font-semibold text-[#09090B] transition hover:bg-white"
            >
              <MapPin className="h-3.5 w-3.5 shrink-0 text-[#BE1E36]" />
              <span className="max-w-[104px] truncate sm:max-w-none">
                Adajan, Surat
              </span>
              <ChevronDown className="h-3.5 w-3.5 shrink-0 text-[#52525B]" />
            </button>

            {isLocationOpen && (
              <>
                <div
                  className="fixed inset-0 z-40"
                  onClick={() => setIsLocationOpen(false)}
                />
                <div className="apple-glass animate-slide-up-fade absolute right-0 z-50 mt-2 w-56 rounded-2xl p-2.5 text-[#09090B]">
                  <div className="flex items-center justify-between rounded-xl bg-black/[0.04] p-2.5">
                    <div>
                      <div className="text-xs font-bold text-[#09090B]">
                        Adajan, Surat
                      </div>
                      <div className="text-[11px] text-[#52525B]">
                        3 km service zone
                      </div>
                    </div>
                    <span className="flex h-6 w-6 items-center justify-center rounded-full bg-emerald-500/15 text-[#059669]">
                      <Check className="h-3.5 w-3.5" />
                    </span>
                  </div>
                </div>
              </>
            )}
          </div>

          <button
            type="button"
            onClick={onOpenBookings}
            className="apple-glass-pill relative flex h-11 items-center gap-1.5 rounded-full px-3 text-xs font-semibold text-[#09090B] sm:hidden"
          >
            <span>Bookings</span>
            {(activeWarrantyCount > 0 || totalBookingsCount > 0) && (
              <span className="inline-flex h-2 w-2 rounded-full bg-[#059669]" />
            )}
          </button>

          <Link
            href="/partner"
            target="_blank"
            rel="noopener noreferrer"
            className="apple-glass-pill hidden h-11 items-center gap-1.5 rounded-full px-4 text-xs font-semibold text-[#09090B] transition hover:bg-white md:inline-flex"
          >
            <span>Partner</span>
            <ArrowUpRight className="h-3.5 w-3.5 text-[#52525B]" />
          </Link>

          <button
            type="button"
            onClick={onOpenBookings}
            title="Priya Sharma"
            aria-label="Account and bookings"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#09090B] font-heading text-xs font-extrabold text-white shadow-md transition hover:bg-[#27272A] active:scale-95"
          >
            P
          </button>
        </div>
      </div>
    </header>
  );
}
