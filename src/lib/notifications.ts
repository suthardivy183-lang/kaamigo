import type { Booking, BookingEvent, QuickMessage } from "@/types/kaamigo";

export const messages: Record<QuickMessage, string> = {
  ARRIVED: "I’m outside",
  CALL_ME: "Please call me",
  AT_GATE: "I’m at the gate",
  WAIT: "I’ll be there in 5 minutes",
};
export const fromPartner: QuickMessage[] = ["ARRIVED", "CALL_ME"];
export const fromCustomer: QuickMessage[] = ["AT_GATE", "WAIT"];
type Kind = BookingEvent["kind"] | "VISIT" | "WARRANTY";
type Copy = Partial<Record<Kind, [string, string]>>;
const customerCopy: Copy = {
  CASE_OPEN: ["Support request received", "Track your case in this booking."],
  CASE_UPDATE: ["Support replied", "View the response in your booking."],
  REFUND: ["Refund recorded", "Support recorded a refund of the customer platform fee."],
  REASSIGNED: ["Finding another technician", "Your request went to another nearby technician."],
  ACCEPTED: ["Booking accepted", "Your technician confirmed the visit."],
  IN_PROGRESS: ["Work started", "Your start PIN was verified."],
  BILLED: ["Your bill is ready", "Review the charges before paying."],
  COMPLETED: ["Payment recorded", "Your 15-day rework warranty is active."],
  CANCELLED: ["Booking cancelled", "No visit fee was charged."],
  ARRIVED: ["Technician update", messages.ARRIVED],
  CALL_ME: ["Technician update", messages.CALL_ME],
  VISIT: ["Visit coming up", "Your visit starts within 30 minutes."],
  WARRANTY: ["Warranty ending soon", "Less than a day remains to request free rework."],
  REWORK: ["Rework requested", "Your request is in the technician’s inbox."],
};
const partnerCopy: Copy = {
  REVERSAL: ["Job fee returned", "Check your updated wallet balance."],
  REQUESTED: ["New job request", "Open Kaamigo to review the offer before it expires."],
  CANCELLED: ["Customer cancelled", "This visit has been cancelled."],
  COMPLETED: ["Payment recorded", "The customer marked this bill as paid."],
  AT_GATE: ["Customer update", messages.AT_GATE],
  WAIT: ["Customer update", messages.WAIT],
  LOW_WALLET: ["Low wallet balance", "Top up your wallet to receive new jobs."],
  REWORK: ["Free rework requested", "The customer requested a warranty visit."],
  VISIT: ["Upcoming job", "Your scheduled visit starts within 30 minutes."],
};

export interface Notice {
  id: string;
  bookingId: string;
  at: number;
  kind: Kind;
  title: string;
  body: string;
  // An inbox retains history. Device delivery is limited to actionable updates.
  until: number;
}
export function notices(b: Booking, partner: string | undefined, now: number): Notice[] {
  const items: Notice[] = [];
  const assigned = b.technician_id;
  if (!assigned || (partner && assigned !== partner)) return items;
  const events = b.activity ?? [];
  const expiry = Date.parse(b.warranty_expires_at ?? "");
  const visit = b.visit_at;
  function add(kind: Kind, at: number, pro: string, until = at + 3600000) {
    if (partner && partner !== pro) return;
    if (pro !== assigned && (kind === "ACCEPTED" || kind in messages)) return;
    const noMatch = kind === "CANCELLED" && b.cancel_reason === "NO_MATCH";
    const copy = noMatch
      ? partner
        ? undefined
        : ["No technician available", "Try again later. No fee was charged."]
      : partner
        ? partnerCopy[kind === "REASSIGNED" ? "REQUESTED" : kind]
        : customerCopy[kind];
    if (!copy) return;
    if (kind === "REQUESTED" || kind === "REASSIGNED")
      until =
        b.status === "REQUESTED" && assigned === pro ? Date.parse(b.offer_expires_at ?? "") : 0;
    if ((kind === "ACCEPTED" || kind in messages) && b.status !== "ACCEPTED") until = 0;
    if (
      (kind === "IN_PROGRESS" && b.status !== "IN_PROGRESS") ||
      (kind === "BILLED" && b.status !== "BILLED")
    )
      until = 0;
    items.push({
      id: [partner || "customer", b.id, kind, pro, ...(kind.startsWith("CASE_") ? [at] : [])].join(
        "/",
      ),
      bookingId: b.id,
      kind,
      at,
      until,
      title: copy[0],
      body: copy[1],
    });
  }
  for (const event of events) add(event.kind, event.at, event.partner);
  if (visit && b.status === "ACCEPTED" && visit - 1800000 <= now && now < visit) {
    const accepted = events.find((e) => e.kind === "ACCEPTED" && e.partner === assigned);
    if (!accepted || accepted.at <= visit - 1800000) add("VISIT", visit - 1800000, assigned, visit);
  }
  if (
    !partner &&
    b.status === "COMPLETED" &&
    expiry - 86400000 <= now &&
    now < expiry &&
    !events.some((e) => e.kind === "REWORK")
  )
    add("WARRANTY", expiry - 86400000, assigned, expiry);
  return items;
}

export function devicePayload(item: Notice, partner?: string) {
  return {
    title: "Kaamigo · " + (partner ? "Partner" : "Customer"),
    body: item.title,
    tag: item.id,
    url: partner ? "/partner#alerts" : "/customer#booking=" + encodeURIComponent(item.bookingId),
  };
}
