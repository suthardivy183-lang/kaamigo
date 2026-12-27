import type { Booking, QuickMessage, Technician, WalletTransaction } from "@/types/kaamigo";
import { distance, inZone, jobPoint, radiusKm, type Point } from "@/lib/geo";

export type RequestDetails = Pick<
  Booking,
  | "customer_name"
  | "customer_address"
  | "customer_lat"
  | "customer_lng"
  | "trade"
  | "lane"
  | "scheduled_slot"
  | "issue_photo_url"
  | "issue_note"
  | "ai_detected_issue"
  | "ai_confidence"
  | "ai_tools_checklist"
  | "technician_id"
> & { max_visit_fee: number };
export type DigitalBillPayload = Pick<
  Booking,
  "labor_amount" | "parts_amount" | "receipt_photo_url" | "hardware_shop_name" | "hardware_bill_no"
>;
export type DispatchCommand =
  | { action: "signal"; id: string; partner: string; kind: QuickMessage | "REWORK" }
  | { action: "bill"; id: string; partner: string; bill: DigitalBillPayload }
  | { action: "pay"; id: string; partner: string; method: "UPI" | "CASH" }
  | { action: "request"; details: RequestDetails }
  | { action: "accept" | "decline" | "expire"; id: string; partner: string }
  | { action: "start"; id: string; partner: string; pin: string }
  | { action: "cancel"; id: string };
export interface DispatchState {
  demo_settings?: { demo_speed_mode: boolean };
  technicians: Technician[];
  bookings: Booking[];
}
export interface DispatchResult {
  booking: Booking;
  changed: Technician[];
  transaction?: WalletTransaction;
  previousBalance?: number;
  pin?: string;
}

export const OFFER_MS = 60000;

// Keep the date on the booking even after midnight, in the Surat service timezone.
export function visitSlots(now: number) {
  return visitOptions(now).map((slot) => slot.label);
}
function visitOptions(now: number) {
  const offset = 330 * 60000;
  const day = 86400000;
  const midnight = Math.floor((now + offset) / day) * day;
  const slots: { label: string; at: number }[] = [];
  for (const date of [midnight, midnight + day]) {
    for (const hour of [10, 14, 16, 18]) {
      if (date + hour * 3600000 - offset <= now) continue;
      const label = new Date(date).toLocaleDateString("en-GB", {
        timeZone: "UTC",
        day: "numeric",
        month: "short",
        year: "numeric",
      });
      slots.push({
        at: date + hour * 3600000 - offset,
        label: label + ", " + (hour === 10 ? "10 AM–12 PM" : `${hour - 12}–${hour - 10} PM`),
      });
    }
  }
  return slots.slice(0, 4);
}
export const isOpen = (b: Booking) => !["CANCELLED", "COMPLETED"].includes(b.status);
export function available(t: Technician, point: Point, now: number) {
  return (
    t.status === "AVAILABLE" &&
    t.verified &&
    (!t.application || t.application.status === "ACTIVE") &&
    t.wallet_balance >= 30 &&
    Date.parse(t.availability_expires_at ?? "") > now &&
    inZone(t) &&
    inZone(point) &&
    distance(t, point) <= radiusKm
  );
}
export function reserved(bookings: Booking[], id: string) {
  return bookings.some((b) => isOpen(b) && b.technician_id === id);
}

export class DispatchError extends Error {}

// Pure transition. The caller commits all changed records together under a lock.
export function transition(
  state: DispatchState,
  cmd: DispatchCommand,
  now: number,
  issuedId?: string,
): DispatchResult {
  const result = evolve(state, cmd, now, issuedId);
  const b = result.booking;
  const partner = b.technician_id!;
  const kind =
    cmd.action === "signal"
      ? cmd.kind
      : cmd.action !== "request" && b.status === "REQUESTED"
        ? "REASSIGNED"
        : b.status;
  b.activity = [...(b.activity ?? []), { kind, at: now, partner }];
  if (result.transaction && result.transaction.balance_after < 30)
    b.activity.push({ kind: "LOW_WALLET", at: now, partner });
  return result;
}

function evolve(
  state: DispatchState,
  cmd: DispatchCommand,
  now: number,
  issuedId?: string,
): DispatchResult {
  const { technicians, bookings } = state;
  const iso = new Date(now).toISOString();
  const deadline = new Date(now + OFFER_MS).toISOString();
  if (cmd.action === "request") {
    const d = cmd.details;
    const t = technicians.find((t) => t.id === d.technician_id);
    if (
      !issuedId ||
      !d ||
      typeof d.customer_address !== "string" ||
      !d.customer_address.trim() ||
      d.customer_address.length > 200 ||
      !inZone(jobPoint(d))
    ) {
      throw new DispatchError("Choose an address in the Adajan service area.");
    }
    if (
      typeof d.customer_name !== "string" ||
      !d.customer_name.trim() ||
      d.customer_name.length > 150 ||
      typeof d.issue_note !== "string" ||
      d.issue_note.length > 5000 ||
      !Array.isArray(d.ai_tools_checklist) ||
      d.ai_tools_checklist.length > 20 ||
      !d.ai_tools_checklist.every((item) => typeof item === "string" && item.length <= 150) ||
      (d.issue_photo_url !== null &&
        (typeof d.issue_photo_url !== "string" ||
          !/^(data:image\/(jpeg|png|webp);base64,|\/samples\/[-a-z]+\.svg$)/.test(
            d.issue_photo_url,
          )))
    ) {
      throw new DispatchError("Check the job description and photo before continuing.");
    }
    if (
      !t ||
      t.trade !== d.trade ||
      !available(t, jobPoint(d), now) ||
      reserved(bookings, t.id) ||
      t.visiting_fee !== d.max_visit_fee
    ) {
      throw new DispatchError(
        "This technician is no longer available at that price. Choose another.",
      );
    }
    if (
      !["URGENT", "SCHEDULED"].includes(d.lane) ||
      (d.lane === "SCHEDULED" && !visitSlots(now).includes(d.scheduled_slot ?? ""))
    ) {
      throw new DispatchError("Choose a valid service time.");
    }
    const booking: Booking = {
      id: issuedId,
      technician_id: t.id,
      customer_name: d.customer_name,
      customer_address: d.customer_address.trim(),
      customer_lat: d.customer_lat,
      customer_lng: d.customer_lng,
      trade: d.trade,
      lane: d.lane,
      visit_at:
        d.lane === "SCHEDULED"
          ? visitOptions(now).find((slot) => slot.label === d.scheduled_slot)?.at
          : null,
      scheduled_slot: d.lane === "SCHEDULED" ? d.scheduled_slot : null,
      issue_photo_url: d.issue_photo_url,
      issue_note: d.issue_note,
      ai_detected_issue: d.ai_detected_issue,
      ai_confidence: d.ai_confidence,
      ai_tools_checklist: d.ai_tools_checklist,
      status: "REQUESTED",
      start_otp: "----",
      otp_verified_at: null,
      platform_fee_customer: 20,
      platform_fee_tech: 30,
      wallet_deducted: false,
      labor_amount: 0,
      parts_amount: 0,
      receipt_photo_url: null,
      hardware_shop_name: null,
      hardware_bill_no: null,
      payment_method: null,
      warranty_expires_at: null,
      customer_rating: null,
      customer_review: null,
      created_at: iso,
      attempted_ids: [t.id],
      max_visit_fee: t.visiting_fee,
      offer_expires_at: deadline,
      cancel_reason: null,
    };
    return { booking, changed: [] };
  }

  const b = bookings.find((row) => row.id === cmd.id);
  if (!b || !b.technician_id || (cmd.action !== "cancel" && b.technician_id !== cmd.partner)) {
    throw new DispatchError("This request has already changed.");
  }
  const t = technicians.find((row) => row.id === b.technician_id);
  if (!t) throw new DispatchError("Technician not found.");
  if (cmd.action === "signal") {
    const allowed =
      cmd.kind === "REWORK"
        ? b.status === "COMPLETED" && Date.parse(b.warranty_expires_at ?? "") > now
        : b.status === "ACCEPTED" && ["ARRIVED", "CALL_ME", "AT_GATE", "WAIT"].includes(cmd.kind);
    if (!allowed || b.activity?.some((event) => event.kind === cmd.kind))
      throw new DispatchError("This message has already been sent or the visit has changed.");
    return { booking: { ...b }, changed: [] };
  }
  if (cmd.action === "bill") {
    const bill = cmd.bill;
    if (
      b.status !== "IN_PROGRESS" ||
      !bill ||
      ![bill.labor_amount, bill.parts_amount].every(
        (n) => Number.isFinite(n) && n >= 0 && n <= 10000000,
      ) ||
      ![bill.hardware_bill_no, bill.hardware_shop_name].every(
        (v) => v === null || (typeof v === "string" && v.length <= 250),
      ) ||
      (bill.receipt_photo_url !== null &&
        (typeof bill.receipt_photo_url !== "string" ||
          !/^(data:image\/(jpeg|png|webp);base64,|\/samples\/[-a-z]+\.svg$)/.test(
            bill.receipt_photo_url,
          )))
    )
      throw new DispatchError("Check the bill details and current job status.");
    return {
      booking: {
        ...b,
        status: "BILLED",
        labor_amount: Math.round(bill.labor_amount),
        parts_amount: Math.round(bill.parts_amount),
        receipt_photo_url: bill.receipt_photo_url,
        hardware_shop_name: bill.hardware_shop_name,
        hardware_bill_no: bill.hardware_bill_no,
      },
      changed: [],
    };
  }
  if (cmd.action === "pay") {
    if (b.status !== "BILLED" || !["CASH", "UPI"].includes(cmd.method))
      throw new DispatchError("This bill is no longer awaiting payment.");
    const duration = state.demo_settings?.demo_speed_mode ? 30000 : 7200000;
    return {
      booking: {
        ...b,
        status: "COMPLETED",
        payment_method: cmd.method,
        warranty_expires_at: new Date(now + 15 * 86400000).toISOString(),
      },
      changed: [
        {
          ...t,
          completed_jobs: t.completed_jobs + 1,
          status: "AVAILABLE",
          availability_expires_at:
            Date.parse(t.availability_expires_at ?? "") > now + 5000
              ? t.availability_expires_at
              : new Date(now + duration).toISOString(),
        },
      ],
    };
  }
  if (cmd.action === "cancel") {
    if (b.status !== "REQUESTED" && b.status !== "ACCEPTED")
      throw new DispatchError("This job can no longer be cancelled.");
    const released: Technician = {
      ...t,
      status: Date.parse(t.availability_expires_at ?? "") > now ? "AVAILABLE" : "EXPIRED",
    };
    return {
      booking: { ...b, status: "CANCELLED", offer_expires_at: null, cancel_reason: "CUSTOMER" },
      changed: b.status === "ACCEPTED" ? [released] : [],
    };
  }
  if (cmd.action === "start") {
    if (b.status !== "ACCEPTED" || b.wallet_deducted || t.status !== "BUSY") {
      throw new DispatchError("Only an accepted job can be started once.");
    }
    if (t.wallet_balance < 30) throw new DispatchError("Recharge your wallet to at least ₹30.");
    const balance = t.wallet_balance - 30;
    return {
      booking: { ...b, status: "IN_PROGRESS", wallet_deducted: true, otp_verified_at: iso },
      changed: [{ ...t, wallet_balance: balance }],
      previousBalance: t.wallet_balance,
      transaction: {
        id: "start-" + b.id,
        technician_id: t.id,
        booking_id: b.id,
        amount: -30,
        balance_after: balance,
        description: "Flat ₹30 job fee deducted (Start PIN verified)",
        created_at: iso,
      },
    };
  }
  if (b.status !== "REQUESTED") throw new DispatchError("This offer has closed.");
  const expired = Date.parse(b.offer_expires_at ?? "") <= now;
  const eligible = available(t, jobPoint(b), now);
  if (cmd.action === "accept") {
    if (expired || !eligible) throw new DispatchError("This offer is no longer available.");
    return {
      booking: { ...b, status: "ACCEPTED", offer_expires_at: null },
      changed: [{ ...t, status: "BUSY", missed_pings: 0 }],
    };
  }
  if (cmd.action !== "decline" && cmd.action !== "expire")
    throw new DispatchError("Unknown action.");
  if (cmd.action === "expire" && !expired && eligible)
    throw new DispatchError("The offer is still open.");
  const missed = t.missed_pings + 1;
  const changed: Technician[] = [
    {
      ...t,
      missed_pings: missed,
      ...(missed >= 2 ? { status: "OFFLINE" as const, availability_expires_at: null } : {}),
    },
  ];
  const tried = b.attempted_ids ?? [t.id];
  const point = jobPoint(b);
  const next = technicians
    .filter(
      (p) =>
        p.trade === b.trade &&
        !tried.includes(p.id) &&
        p.visiting_fee <= (b.max_visit_fee ?? t.visiting_fee) &&
        available(p, point, now) &&
        !reserved(bookings, p.id),
    )
    .sort((a, b) => distance(a, point) - distance(b, point))[0];
  return {
    changed,
    booking: next
      ? {
          ...b,
          technician_id: next.id,
          attempted_ids: [...tried, next.id],
          offer_expires_at: deadline,
        }
      : { ...b, status: "CANCELLED", offer_expires_at: null, cancel_reason: "NO_MATCH" },
  };
}
