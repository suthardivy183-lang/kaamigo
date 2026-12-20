"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useKaamigoClock, useKaamigoStore } from "@/lib/store";
import type { Technician, TechnicianStatus, Trade } from "@/types/kaamigo";

export interface ExpiryToastNotification {
  id: string;
  technicianId: string;
  technicianName: string;
  trade: Trade;
  message: string;
  expiredAtMs: number;
}

/**
 * Kaamigo Real-Time 2-Hour / 30-Second Auto-Expiry Engine
 * - Checks all AVAILABLE technicians' `availability_expires_at` every second
 * - Flips expired pros from AVAILABLE -> EXPIRED across all tabs/screens
 * - Detects both local timer expiries and cross-tab BroadcastChannel/Supabase
 *   AVAILABLE -> EXPIRED transitions to emit real-time toast notifications
 */
export function useAvailabilityEngine(filterTrade?: Trade) {
  const {
    technicians,
    demoSettings,
    isHydrated,
    updateTechnician,
    checkInTechnician,
    setDemoSpeedMode,
  } = useKaamigoStore();
  const nowMs = useKaamigoClock();

  const [expiryToasts, setExpiryToasts] = useState<ExpiryToastNotification[]>(
    []
  );
  const [recentlyExpiredIds, setRecentlyExpiredIds] = useState<string[]>([]);

  const prevStatusMapRef = useRef<Map<string, TechnicianStatus> | null>(null);

  const dismissToast = useCallback((toastId: string) => {
    setExpiryToasts((prev) => prev.filter((t) => t.id !== toastId));
  }, []);

  const pushExpiryToast = useCallback((tech: Technician) => {
    const toastId = `exp-${tech.id}-${Date.now()}`;
    const notification: ExpiryToastNotification = {
      id: toastId,
      technicianId: tech.id,
      technicianName: tech.name,
      trade: tech.trade,
      message: `${tech.name}'s availability window expired — auto-removed to prevent ghost booking.`,
      expiredAtMs: Date.now(),
    };

    setExpiryToasts((prev) => [notification, ...prev.slice(0, 2)]);
    setRecentlyExpiredIds((prev) =>
      prev.includes(tech.id) ? prev : [tech.id, ...prev]
    );

    window.setTimeout(() => {
      setExpiryToasts((prev) => prev.filter((t) => t.id !== toastId));
    }, 6500);
  }, []);

  // Watch AVAILABLE -> EXPIRED status transitions (whether triggered locally or from Partner/Admin tab)
  useEffect(() => {
    if (!isHydrated) return;

    const prevMap = prevStatusMapRef.current;
    const nextMap = new Map<string, TechnicianStatus>();

    for (const tech of technicians) {
      nextMap.set(tech.id, tech.status);

      if (prevMap) {
        const previousStatus = prevMap.get(tech.id);
        if (
          previousStatus === "AVAILABLE" &&
          tech.status === "EXPIRED" &&
          (!filterTrade || tech.trade === filterTrade)
        ) {
          // Defer state update slightly via microtask to satisfy strict react-hooks rules
          queueMicrotask(() => {
            pushExpiryToast(tech);
          });
        }
      }
    }

    prevStatusMapRef.current = nextMap;
  }, [filterTrade, isHydrated, pushExpiryToast, technicians]);

  // 1-second active guard ensuring zero drift between countdown UI and status flip
  useEffect(() => {
    if (!isHydrated) return;

    for (const tech of technicians) {
      if (tech.status === "AVAILABLE" && tech.availability_expires_at) {
        const expiresMs = new Date(tech.availability_expires_at).getTime();
        if (expiresMs <= nowMs) {
          void updateTechnician(tech.id, { status: "EXPIRED" });
        }
      }
    }
  }, [isHydrated, nowMs, technicians, updateTechnician]);

  const toggleDemoSpeed = useCallback(async () => {
    await setDemoSpeedMode(!demoSettings.demo_speed_mode);
  }, [demoSettings.demo_speed_mode, setDemoSpeedMode]);

  return {
    nowMs,
    demoSpeedMode: demoSettings.demo_speed_mode,
    toggleDemoSpeed,
    checkInTechnician,
    expiryToasts,
    recentlyExpiredIds,
    dismissToast,
  };
}
