import type { ApplicationStatus, PartnerApplication, Technician, Trade } from "@/types/kaamigo";

// Approximate service zones, matching the existing Adajan demo map.
export const zones = [
  { name: "Honey Park Road", lat: 21.2012, lng: 72.7885, km: 0.8 },
  { name: "LP Savani Road", lat: 21.2028, lng: 72.7904, km: 0.9 },
  { name: "Gujarat Gas Circle", lat: 21.1892, lng: 72.8011, km: 1.1 },
  { name: "Anand Mahal Road", lat: 21.2064, lng: 72.7988, km: 1.4 },
  { name: "Pal Gam", lat: 21.1865, lng: 72.7782, km: 1.9 },
  { name: "Rander Road", lat: 21.2134, lng: 72.7851, km: 2.3 },
];
export const trades: Trade[] = ["Electrical", "Plumbing", "AC & Appliance"];

export interface ApplicationInput {
  name: string;
  phone: string;
  trade: Trade;
  area: string;
  experience: number;
  fee: number;
  payout: PartnerApplication["payout"];
  photo: string | null;
}

export type Applicant = Technician & { application: PartnerApplication };

export function canWork(pro: Technician) {
  return !pro.application || pro.application.status === "ACTIVE";
}

export function buildApplication(
  input: ApplicationInput,
  existing: Technician[],
  id?: string,
): Applicant {
  const previous = existing.find((t) => t.id === id);
  if (id && previous?.application?.status !== "REJECTED") {
    throw new Error("Only rejected applications can be resubmitted.");
  }
  const name = input.name.trim().replace(/\s+/g, " ");
  if (!/^[\p{L}][\p{L}\p{M} .’'-]{1,59}$/u.test(name)) {
    throw new Error("Enter a valid name, up to 60 characters.");
  }
  const mobile = input.phone
    .trim()
    .replace(/[ ()-]/g, "")
    .replace(/^\+91/, "");
  if (!/^[6-9]\d{9}$/.test(mobile)) throw new Error("Enter a 10-digit Indian mobile number.");
  if (existing.some((t) => t.id !== id && t.phone.replace(/\D/g, "").slice(-10) === mobile)) {
    throw new Error("This mobile number is already registered. Check your existing application.");
  }
  const zone = zones.find((z) => z.name === input.area);
  if (!zone || !trades.includes(input.trade)) throw new Error("Choose a service area and trade.");
  if (!Number.isInteger(input.experience) || input.experience < 0 || input.experience > 70) {
    throw new Error("Experience must be between 0 and 70 years.");
  }
  if (!Number.isInteger(input.fee) || input.fee < 0 || input.fee > 9999) {
    throw new Error("Enter a visiting fee between ₹0 and ₹9,999.");
  }
  if (!["UPI", "Bank transfer"].includes(input.payout))
    throw new Error("Choose a payout preference.");
  if (
    input.photo &&
    (!input.photo.startsWith("data:image/jpeg;base64,") || input.photo.length > 100000)
  ) {
    throw new Error("Choose a smaller profile photo.");
  }
  return {
    id: id ?? `tech-${crypto.randomUUID()}`,
    name,
    phone: `+91 ${mobile}`,
    trade: input.trade,
    avatar_initials: name
      .split(" ")
      .slice(0, 2)
      .map((p) => p[0])
      .join("")
      .toUpperCase(),
    visiting_fee: input.fee,
    lat: zone.lat,
    lng: zone.lng,
    area_name: zone.name,
    distance_km: zone.km,
    verified: false,
    status: "OFFLINE",
    availability_expires_at: null,
    wallet_balance: 0,
    completed_jobs: 0,
    rating: 0,
    missed_pings: 0,
    cancellation_rate: 0,
    is_demo_live_pro: false,
    application: {
      experience: input.experience,
      payout: input.payout,
      photo: input.photo,
      submitted_at: new Date().toISOString(),
      status: "PENDING",
      reason: null,
    },
  };
}

const transitions: Record<ApplicationStatus, ApplicationStatus[]> = {
  PENDING: ["VERIFIED", "REJECTED"],
  VERIFIED: ["ACTIVE", "REJECTED"],
  REJECTED: [],
  ACTIVE: ["SUSPENDED"],
  SUSPENDED: ["ACTIVE"],
};

export function reviewApplication(pro: Applicant, status: ApplicationStatus, note = ""): Applicant {
  if (!transitions[pro.application.status].includes(status)) {
    throw new Error("Application status changed. Review the latest details.");
  }
  const reason = note.trim();
  if (["REJECTED", "SUSPENDED"].includes(status) && (!reason || reason.length > 200)) {
    throw new Error("Give the technician a reason in 200 characters or less.");
  }
  return {
    ...pro,
    verified: status === "VERIFIED" || status === "ACTIVE",
    status: "OFFLINE",
    availability_expires_at: null,
    application: { ...pro.application, status, reason: reason || null },
  };
}
