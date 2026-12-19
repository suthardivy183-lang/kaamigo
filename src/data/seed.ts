import type {
  Booking,
  DemoSettings,
  KaamigoDatabaseSnapshot,
  Technician,
  WalletTransaction,
} from "@/types/kaamigo";

export const ADAJAN_CENTER = {
  lat: 21.1959,
  lng: 72.7933,
  neighborhood: "Adajan",
  city: "Surat",
  state: "Gujarat",
  fullLabel: "Adajan, Surat, Gujarat",
} as const;

const MINUTE_MS = 60 * 1000;
const HOUR_MS = 60 * MINUTE_MS;

/**
 * Generates fresh seed data for the 7 Adajan, Surat technicians
 * relative to `referenceMs` so countdown timers match exact remaining durations.
 */
export function createSeedTechnicians(referenceMs: number = Date.now()): Technician[] {
  const isoAfterMinutes = (minutes: number) =>
    new Date(referenceMs + minutes * MINUTE_MS).toISOString();

  return [
    {
      id: "tech-ramesh-patel",
      name: "Ramesh Patel",
      phone: "+91 98251 44210",
      trade: "Electrical",
      avatar_initials: "RP",
      rating: 4.9,
      completed_jobs: 142,
      verified: true,
      visiting_fee: 99,
      lat: 21.2012,
      lng: 72.7885,
      distance_km: 0.8,
      area_name: "Honey Park Road, Adajan",
      status: "AVAILABLE",
      availability_expires_at: isoAfterMinutes(102), // 1h 42m remaining
      wallet_balance: 500,
      missed_pings: 0,
      cancellation_rate: 1.4,
      is_demo_live_pro: true,
    },
    {
      id: "tech-imran-shaikh",
      name: "Imran Shaikh",
      phone: "+91 98794 31820",
      trade: "Electrical",
      avatar_initials: "IS",
      rating: 4.8,
      completed_jobs: 89,
      verified: true,
      visiting_fee: 99,
      lat: 21.2064,
      lng: 72.7988,
      distance_km: 1.4,
      area_name: "Anand Mahal Road, Adajan",
      status: "AVAILABLE",
      availability_expires_at: isoAfterMinutes(54), // 54m remaining
      wallet_balance: 440,
      missed_pings: 0,
      cancellation_rate: 2.1,
      is_demo_live_pro: false,
    },
    {
      id: "tech-suresh-verma",
      name: "Suresh Verma",
      phone: "+91 99042 77512",
      trade: "Electrical",
      avatar_initials: "SV",
      rating: 4.5,
      completed_jobs: 61,
      verified: true,
      visiting_fee: 99,
      lat: 21.1892,
      lng: 72.8011,
      distance_km: 1.1,
      area_name: "Gujarat Gas Circle, Adajan",
      status: "EXPIRED",
      availability_expires_at: isoAfterMinutes(-18), // 2h timer expired — Ghost-Availability protection
      wallet_balance: 320,
      missed_pings: 2,
      cancellation_rate: 4.8,
      is_demo_live_pro: false,
    },
    {
      id: "tech-mahesh-solanki",
      name: "Mahesh Solanki",
      phone: "+91 98254 60918",
      trade: "Plumbing",
      avatar_initials: "MS",
      rating: 4.9,
      completed_jobs: 118,
      verified: true,
      visiting_fee: 99,
      lat: 21.2028,
      lng: 72.7904,
      distance_km: 0.9,
      area_name: "LP Savani Road, Adajan",
      status: "AVAILABLE",
      availability_expires_at: isoAfterMinutes(88), // 1h 28m remaining
      wallet_balance: 610,
      missed_pings: 0,
      cancellation_rate: 0.8,
      is_demo_live_pro: false,
    },
    {
      id: "tech-deepak-yadav",
      name: "Deepak Yadav",
      phone: "+91 97273 51209",
      trade: "Plumbing",
      avatar_initials: "DY",
      rating: 4.7,
      completed_jobs: 74,
      verified: true,
      visiting_fee: 89,
      lat: 21.1865,
      lng: 72.7782,
      distance_km: 1.9,
      area_name: "Pal Gam, Adajan",
      status: "AVAILABLE",
      availability_expires_at: isoAfterMinutes(65), // 1h 05m remaining
      wallet_balance: 380,
      missed_pings: 1,
      cancellation_rate: 2.7,
      is_demo_live_pro: false,
    },
    {
      id: "tech-farhan-ansari",
      name: "Farhan Ansari",
      phone: "+91 98981 83450",
      trade: "AC & Appliance",
      avatar_initials: "FA",
      rating: 4.9,
      completed_jobs: 165,
      verified: true,
      visiting_fee: 149,
      lat: 21.1921,
      lng: 72.7824,
      distance_km: 1.2,
      area_name: "Star Bazaar, Adajan",
      status: "AVAILABLE",
      availability_expires_at: isoAfterMinutes(111), // 1h 51m remaining
      wallet_balance: 720,
      missed_pings: 0,
      cancellation_rate: 1.2,
      is_demo_live_pro: false,
    },
    {
      id: "tech-kiran-joshi",
      name: "Kiran Joshi",
      phone: "+91 99250 19473",
      trade: "AC & Appliance",
      avatar_initials: "KJ",
      rating: 4.6,
      completed_jobs: 52,
      verified: true,
      visiting_fee: 149,
      lat: 21.2134,
      lng: 72.7851,
      distance_km: 2.3,
      area_name: "Rander Road, Adajan",
      status: "BUSY",
      availability_expires_at: null, // Currently on an active job
      wallet_balance: 290,
      missed_pings: 1,
      cancellation_rate: 3.5,
      is_demo_live_pro: false,
    },
  ];
}

export function createSeedWalletTransactions(
  referenceMs: number = Date.now()
): WalletTransaction[] {
  return [
    {
      id: "wtx-seed-002",
      technician_id: "tech-ramesh-patel",
      booking_id: null,
      amount: -30,
      balance_after: 500,
      description: "Flat ₹30 job fee deducted (Start OTP verified) — 0% labor cut",
      created_at: new Date(referenceMs - 4 * HOUR_MS).toISOString(),
    },
    {
      id: "wtx-seed-001",
      technician_id: "tech-ramesh-patel",
      booking_id: null,
      amount: 530,
      balance_after: 530,
      description: "UPI Prepaid Wallet Top-Up (Adajan Partner Hub)",
      created_at: new Date(referenceMs - 48 * HOUR_MS).toISOString(),
    },
  ];
}

export const DEFAULT_DEMO_SETTINGS: DemoSettings = {
  id: 1,
  demo_speed_mode: false,
};

export const SEED_BOOKINGS: Booking[] = [];

export const SEED_TECHNICIANS: Technician[] = createSeedTechnicians();

export const SEED_WALLET_TRANSACTIONS: WalletTransaction[] =
  createSeedWalletTransactions();

export function createSeedSnapshot(
  referenceMs: number = Date.now()
): KaamigoDatabaseSnapshot {
  return {
    technicians: createSeedTechnicians(referenceMs),
    bookings: [...SEED_BOOKINGS],
    wallet_transactions: createSeedWalletTransactions(referenceMs),
    demo_settings: {
      ...DEFAULT_DEMO_SETTINGS,
      updated_at: new Date(referenceMs).toISOString(),
    },
  };
}
