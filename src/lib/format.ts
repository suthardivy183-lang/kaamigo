import type { TechnicianStatus, Trade } from "@/types/kaamigo";

export function formatINR(amount: number): string {
  return `₹${amount.toLocaleString("en-IN")}`;
}

/**
 * Formats remaining availability window for general displays:
 * - > 60 min: "1h 42m remaining"
 * - 1..60 min: "54m remaining"
 * - 1..59 sec: "28s remaining"
 * - <= 0: "2h timer expired"
 */
export function formatRemainingWindow(
  expiresAtIso: string | null,
  nowMs: number
): string {
  if (!expiresAtIso) return "No active timer";
  const diffMs = new Date(expiresAtIso).getTime() - nowMs;
  if (diffMs <= 0) return "2h timer expired";

  const totalSeconds = Math.ceil(diffMs / 1000);
  if (totalSeconds < 60) {
    return `${totalSeconds}s remaining`;
  }

  const totalMinutes = Math.ceil(diffMs / 60000);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;

  if (hours > 0) {
    return minutes > 0
      ? `${hours}h ${String(minutes).padStart(2, "0")}m remaining`
      : `${hours}h remaining`;
  }
  return `${minutes}m remaining`;
}

/**
 * Live per-second countdown pill string for Customer Shortlist & Partner Cockpit:
 * - Under 60s (e.g. 30s Demo Speed): "00:24"
 * - Under 60m: "53m 48s"
 * - >= 60m: "1h 41m 58s"
 * Visibly ticks down every single second in real time.
 */
export function formatLiveCountdownClock(
  expiresAtIso: string | null,
  nowMs: number
): string {
  if (!expiresAtIso) return "00:00";
  const diffMs = new Date(expiresAtIso).getTime() - nowMs;
  if (diffMs <= 0) return "00:00";

  const totalSeconds = Math.max(0, Math.ceil(diffMs / 1000));
  if (totalSeconds < 60) {
    return `00:${String(totalSeconds).padStart(2, "0")}`;
  }

  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  if (hours > 0) {
    return `${hours}h ${String(minutes).padStart(2, "0")}m ${String(
      seconds
    ).padStart(2, "0")}s`;
  }

  return `${minutes}m ${String(seconds).padStart(2, "0")}s`;
}

export function estimateEtaRangeMinutes(distanceKm: number): string {
  const minEta = Math.max(6, Math.round(distanceKm * 4 + 5));
  const maxEta = minEta + 4;
  return `~${minEta}–${maxEta} mins`;
}

export function formatWarrantyExpiryDate(isoDate: string | null): string {
  if (!isoDate) return "15 days from completion";
  const parsed = new Date(isoDate);
  if (Number.isNaN(parsed.getTime())) return "15 days from completion";
  return parsed.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

export function getStatusMeta(status: TechnicianStatus): {
  label: string;
  dotClass: string;
  lightBadgeClass: string;
  darkBadgeClass: string;
} {
  switch (status) {
    case "AVAILABLE":
      return {
        label: "AVAILABLE",
        dotClass: "bg-[#059669]",
        lightBadgeClass:
          "bg-[#ECFDF5] text-[#059669] border border-[#059669]/25",
        darkBadgeClass:
          "bg-[#059669]/20 text-[#34D399] border border-[#059669]/40",
      };
    case "BUSY":
      return {
        label: "ON ACTIVE JOB",
        dotClass: "bg-[#D97706]",
        lightBadgeClass:
          "bg-[#FFFBEB] text-[#D97706] border border-[#D97706]/25",
        darkBadgeClass:
          "bg-[#D97706]/20 text-[#FBBF24] border border-[#D97706]/40",
      };
    case "EXPIRED":
      return {
        label: "AUTO-OFFLINE",
        dotClass: "bg-[#BE1E36]",
        lightBadgeClass:
          "bg-[#FDF2F4] text-[#BE1E36] border border-[#BE1E36]/25",
        darkBadgeClass:
          "bg-[#BE1E36]/20 text-[#FDA4AF] border border-[#BE1E36]/40",
      };
    case "OFFLINE":
    default:
      return {
        label: "OFFLINE",
        dotClass: "bg-[#6B7280]",
        lightBadgeClass:
          "bg-slate-100 text-[#6B7280] border border-[#E5E7EB]",
        darkBadgeClass:
          "bg-slate-800 text-slate-300 border border-slate-700",
      };
  }
}

export function getTradeAccent(trade: Trade): {
  badgeLight: string;
  badgeDark: string;
} {
  switch (trade) {
    case "Electrical":
      return {
        badgeLight: "bg-[#FFFBEB] text-[#B45309] border-[#FDE68A]",
        badgeDark: "bg-amber-500/15 text-amber-300 border-amber-500/30",
      };
    case "Plumbing":
      return {
        badgeLight: "bg-[#EFF6FF] text-[#2563EB] border-[#BFDBFE]",
        badgeDark: "bg-blue-500/15 text-blue-300 border-blue-500/30",
      };
    case "AC & Appliance":
      return {
        badgeLight: "bg-[#ECFDF5] text-[#059669] border-[#A7F3D0]",
        badgeDark: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30",
      };
  }
}
