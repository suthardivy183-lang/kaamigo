"use client";

import React from "react";
import { motion } from "motion/react";
import { cn } from "@/lib/utils";

export interface TubelightNavItem {
  id: string;
  label: string;
  icon?: React.ComponentType<{ className?: string }>;
  badgeDot?: boolean;
  onClick: () => void;
}

interface TubelightNavProps {
  items: TubelightNavItem[];
  activeId: string;
  layoutId?: string;
  className?: string;
}

/**
 * 21st.dev Tubelight Navbar indicator — sleek pill navigation with a glowing
 * overhead crimson tubelight lamp & soft light cone sliding onto the active tab.
 */
export function TubelightNav({
  items,
  activeId,
  layoutId = "kaamigo-tubelight",
  className,
}: TubelightNavProps) {
  return (
    <nav
      aria-label="Primary navigation"
      className={cn("flex items-center gap-1", className)}
    >
      {items.map((item) => {
        const isActive = item.id === activeId;
        const Icon = item.icon;

        return (
          <button
            key={item.id}
            type="button"
            onClick={item.onClick}
            className={cn(
              "relative flex cursor-pointer items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors",
              isActive
                ? "text-[#121011]"
                : "text-[#64606A] hover:text-[#121011]"
            )}
          >
            {isActive && (
              <motion.div
                layoutId={layoutId}
                transition={{
                  type: "spring",
                  stiffness: 380,
                  damping: 30,
                }}
                className="absolute inset-0 -z-0 rounded-full bg-black/[0.06]"
              >
                {/* Glowing Tubelight Lamp Bar + Diffused Light Cone */}
                <span className="absolute -top-1.5 left-1/2 h-1 w-7 -translate-x-1/2 rounded-t-full bg-[#BE1E36]">
                  <span className="absolute -top-1.5 -left-2 h-5 w-11 rounded-full bg-[#BE1E36]/25 blur-md" />
                  <span className="absolute -top-0.5 left-0.5 h-3.5 w-6 rounded-full bg-[#BE1E36]/30 blur-sm" />
                </span>
              </motion.div>
            )}

            <span className="relative z-10 inline-flex items-center gap-1.5">
              {Icon && <Icon className="h-3.5 w-3.5 shrink-0" />}
              <span>{item.label}</span>
              {item.badgeDot && (
                <span className="inline-flex h-2 w-2 rounded-full bg-[#059669]" />
              )}
            </span>
          </button>
        );
      })}
    </nav>
  );
}
