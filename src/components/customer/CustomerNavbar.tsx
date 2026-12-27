"use client";
import {AlertBell} from "@/components/Notifications";

import React, { useState } from "react";
import Link from "next/link";
import { ArrowUpRight, Check, ChevronDown, MapPin, Receipt } from "lucide-react";
import { TubelightNav } from "@/components/ui/tubelight-navbar";
import { UserAccountMenu } from "@/components/auth/UserAccountMenu";

interface CustomerNavbarProps {
  address?: string;
  onChoose?: () => void;
  activeSection: "book" | "bookings";
  activeWarrantyCount: number;
  totalBookingsCount: number;
  onSelectBook: () => void;
  onOpenBookings: () => void;
}

export function CustomerNavbar({
  address,
  onChoose,
  activeSection,
  activeWarrantyCount,
  totalBookingsCount,
  onSelectBook,
  onOpenBookings,
}: CustomerNavbarProps) {
  const [isLocationOpen, setIsLocationOpen] = useState(false);

  return (
    <header className="pointer-events-none fixed inset-x-0 top-[max(0.75rem,env(safe-area-inset-top))] z-50 px-3 lg:px-4">
      <div className="flex items-center justify-between gap-2">
        {/* Left: Floating Frosted Apple Glass Brand + Nav Capsule */}
        <div className="apple-glass-pill pointer-events-auto flex h-11 items-center gap-1 rounded-full py-1 pr-2 pl-1.5 text-[#09090B] sm:h-12 sm:py-1.5 sm:pl-2">
          <button
            type="button"
            onClick={onSelectBook}
            className="flex items-center gap-2 rounded-full pr-1.5 pl-0.5 text-left focus:outline-none sm:pr-2.5 sm:pl-1"
          >
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#BE1E36] font-heading text-xs font-black tracking-tighter text-white shadow-xs">
              K
            </span>
            <span className="hidden font-heading text-base font-extrabold tracking-tight text-[#09090B] min-[520px]:inline">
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

        {/* Right: Floating Frosted Glass Capsules (Location + Bookings + Partner + Avatar) */}
        <div className="pointer-events-auto flex items-center gap-1.5 sm:gap-2">
          <div className="relative">
            <button
              type="button"
              aria-label="Choose service location"
              onClick={() => onChoose ? onChoose() : setIsLocationOpen(prev => !prev)}
              className="apple-glass-pill flex h-10 items-center gap-1 rounded-full px-2 text-xs font-semibold text-[#09090B] transition hover:bg-white sm:h-11 sm:gap-1.5 sm:px-3.5"
            >
              <MapPin className="h-3.5 w-3.5 shrink-0 text-[#BE1E36]" />
              <span className="hidden max-w-[calc(100vw-340px)] truncate min-[365px]:inline min-[450px]:max-w-24 lg:max-w-48">{address || "Adajan"}</span>
              <ChevronDown className="hidden h-3.5 w-3.5 shrink-0 text-[#52525B] min-[400px]:inline" />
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
                        {address}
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

          <AlertBell />
          <button
            type="button"
            onClick={onOpenBookings}
            aria-label="My Bookings and Warranties"
            className="apple-glass-pill relative flex h-10 w-10 items-center justify-center rounded-full text-[#09090B] sm:hidden"
          >
            <Receipt className="h-4 w-4" />
            {(activeWarrantyCount > 0 || totalBookingsCount > 0) && (
              <span className="absolute top-1.5 right-1.5 inline-flex h-2 w-2 rounded-full bg-[#059669]" />
            )}
          </button>

          <Link
            href="/partner"
            target="_blank"
            rel="noopener noreferrer"
            className="apple-glass-pill hidden h-11 items-center gap-1.5 rounded-full px-4 text-xs font-semibold text-[#09090B] transition hover:bg-white lg:inline-flex"
          >
            <span>Partner</span>
            <ArrowUpRight className="h-3.5 w-3.5 text-[#52525B]" />
          </Link>

          <UserAccountMenu
            variant="light"
            onOpenBookings={onOpenBookings}
          />
        </div>
      </div>
    </header>
  );
}
