import { transition, type DispatchCommand } from "@/lib/dispatch";
import type { KaamigoDatabaseSnapshot } from "@/types/kaamigo";

export function deviceId() {
  let token = localStorage.getItem("kaamigo_device");
  if (!token) {
    token = crypto.randomUUID();
    localStorage.setItem("kaamigo_device", token);
  }
  return token;
}

interface Reply {
  id: string;
  pin?: string;
  previousBalance?: number;
  deductedAmount?: number;
  missedPings?: number;
}

export async function sendCommand(cmd: DispatchCommand | { action: "request" }): Promise<Reply> {
  const res = await fetch("/api/dispatch", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(cmd.action === "request" ? { "x-kaamigo-device": deviceId() } : {}),
    },
    body: JSON.stringify(cmd),
    signal: AbortSignal.timeout(15000),
  });
  const data = await res.json();
  if (!res.ok || !data.id) throw new Error(data.error || "Could not save this booking.");
  return data;
}

// Only the booking browser receives the PIN. Never add it to shared snapshots.
export const pinKey = (id: string) => "kaamigo_pin_" + id;
export function getBookingPin(id: string) {
  try {
    return localStorage.getItem(pinKey(id));
  } catch {
    return null;
  }
}

export async function dispatchLocal(
  cmd: DispatchCommand,
  read: () => KaamigoDatabaseSnapshot,
  save: (state: KaamigoDatabaseSnapshot) => void,
): Promise<Reply> {
  const issued =
    cmd.action === "request"
      ? await sendCommand({ action: "request" })
      : cmd.action === "start"
        ? await sendCommand(cmd)
        : undefined;
  if (!navigator.locks) throw new Error("Open Kaamigo over HTTPS or localhost to book.");
  return navigator.locks.request("kaamigo-dispatch", () => {
    const state = read();
    const result = transition(state, cmd, Date.now(), issued?.id);
    const { booking, changed, transaction } = result;
    if (cmd.action === "request") {
      let profile = localStorage.getItem("kaamigo_customer_profile");
      if (!profile) {
        profile = crypto.randomUUID();
        localStorage.setItem("kaamigo_customer_profile", profile);
      }
      booking.customer_feed = "local:" + profile;
    }
    if (issued?.pin) localStorage.setItem(pinKey(booking.id), issued.pin);
    save({
      ...state,
      bookings: [booking, ...state.bookings.filter((b) => b.id !== booking.id)],
      technicians: state.technicians.map((t) => changed.find((p) => p.id === t.id) ?? t),
      wallet_transactions: transaction
        ? [transaction, ...state.wallet_transactions]
        : state.wallet_transactions,
    });
    return {
      id: booking.id,
      previousBalance: result.previousBalance,
      deductedAmount: cmd.action === "start" ? booking.platform_fee_tech : undefined,
      missedPings: changed[0]?.missed_pings,
    };
  });
}
