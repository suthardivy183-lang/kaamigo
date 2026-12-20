"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { createSeedSnapshot } from "@/data/seed";
import { isSupabaseConfigured, supabase } from "@/lib/supabase";
import type {
  Booking,
  CustomerBookingDraft,
  DemoSettings,
  KaamigoDatabaseSnapshot,
  Technician,
  WalletTransaction,
} from "@/types/kaamigo";

const LOCAL_STORAGE_KEY = "kaamigo_db_v1";
const DRAFT_STORAGE_KEY = "kaamigo_customer_draft_v1";
const BROADCAST_CHANNEL_NAME = "kaamigo_realtime_v1";

export const INITIAL_CUSTOMER_DRAFT: CustomerBookingDraft = {
  trade: "Electrical",
  lane: "URGENT",
  scheduled_slot: null,
  issue_photo_url: null,
  issue_note: "",
  sample_id: null,
  ai_analysis: null,
};

const REAL_AVAILABILITY_MS = 2 * 60 * 60 * 1000; // 2 hours
const DEMO_SPEED_AVAILABILITY_MS = 30 * 1000; // 30 seconds for live Expo demo

export type SyncMode = "supabase" | "local-broadcast";

interface BroadcastPayload {
  type: "SNAPSHOT_UPDATED";
  senderId: string;
  snapshot: KaamigoDatabaseSnapshot;
}

export interface StartOtpVerificationResult {
  ok: boolean;
  error?: string;
  previousBalance?: number;
  newBalance?: number;
  deductedAmount?: number;
}

export interface DeclinePingResult {
  missedPings: number;
  putOnCooldown: boolean;
}

export interface DigitalBillPayload {
  labor_amount: number;
  parts_amount: number;
  receipt_photo_url: string | null;
  hardware_shop_name: string | null;
  hardware_bill_no: string | null;
}

export interface KaamigoStoreContextValue {
  technicians: Technician[];
  bookings: Booking[];
  walletTransactions: WalletTransaction[];
  demoSettings: DemoSettings;
  liveDemoPro: Technician;
  syncMode: SyncMode;
  isHydrated: boolean;
  updateTechnician: (id: string, patch: Partial<Technician>) => Promise<void>;
  checkInTechnician: (id: string) => Promise<void>;
  setTechnicianOffline: (id: string) => Promise<void>;
  createBooking: (booking: Booking) => Promise<void>;
  updateBooking: (id: string, patch: Partial<Booking>) => Promise<void>;
  acceptBooking: (bookingId: string) => Promise<void>;
  declineOrMissBooking: (bookingId: string) => Promise<DeclinePingResult>;
  cancelBookingBeforeOtp: (bookingId: string) => Promise<void>;
  verifyStartOtpAndDeductFee: (
    bookingId: string,
    enteredOtp: string
  ) => Promise<StartOtpVerificationResult>;
  submitDigitalBill: (
    bookingId: string,
    bill: DigitalBillPayload
  ) => Promise<void>;
  completeBookingPayment: (
    bookingId: string,
    paymentMethod: "UPI" | "CASH"
  ) => Promise<void>;
  submitBookingRating: (
    bookingId: string,
    rating: number,
    review: string
  ) => Promise<void>;
  recordWalletTransaction: (
    tx: Omit<WalletTransaction, "id" | "created_at"> & {
      id?: string;
      created_at?: string;
    }
  ) => Promise<void>;
  setDemoSpeedMode: (enabled: boolean) => Promise<void>;
  triggerGhostExpiryCountdown: (techId?: string) => Promise<Technician | null>;
  resetDemoData: () => Promise<void>;
  customerDraft: CustomerBookingDraft;
  updateCustomerDraft: (patch: Partial<CustomerBookingDraft>) => void;
  resetCustomerDraft: () => void;
}

const KaamigoStoreContext = createContext<KaamigoStoreContextValue | undefined>(
  undefined
);

const KaamigoClockContext = createContext<number>(1766128800000);

function readLocalSnapshot(): KaamigoDatabaseSnapshot {
  if (typeof window === "undefined") {
    return createSeedSnapshot();
  }
  try {
    const raw = window.localStorage.getItem(LOCAL_STORAGE_KEY);
    if (!raw) {
      const fresh = createSeedSnapshot(Date.now());
      window.localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(fresh));
      return fresh;
    }
    const parsed = JSON.parse(raw) as Partial<KaamigoDatabaseSnapshot>;
    if (
      !Array.isArray(parsed.technicians) ||
      parsed.technicians.length === 0 ||
      !parsed.demo_settings
    ) {
      const fresh = createSeedSnapshot(Date.now());
      window.localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(fresh));
      return fresh;
    }
    return {
      technicians: parsed.technicians,
      bookings: Array.isArray(parsed.bookings) ? parsed.bookings : [],
      wallet_transactions: Array.isArray(parsed.wallet_transactions)
        ? parsed.wallet_transactions
        : [],
      demo_settings: parsed.demo_settings,
    };
  } catch {
    const fallback = createSeedSnapshot(Date.now());
    try {
      window.localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(fallback));
    } catch {
      // Ignore storage quota errors in private mode
    }
    return fallback;
  }
}

export function KaamigoProvider({ children }: { children: React.ReactNode }) {
  // Deterministic initial snapshot before hydration
  const [snapshot, setSnapshot] = useState<KaamigoDatabaseSnapshot>(() =>
    createSeedSnapshot(1766128800000)
  );
  const [isHydrated, setIsHydrated] = useState(false);
  const [nowMs, setNowMs] = useState<number>(1766128800000);
  const [syncMode, setSyncMode] = useState<SyncMode>(
    isSupabaseConfigured ? "supabase" : "local-broadcast"
  );
  const [customerDraft, setCustomerDraft] = useState<CustomerBookingDraft>(
    INITIAL_CUSTOMER_DRAFT
  );

  const tabIdRef = useRef<string>("");
  const channelRef = useRef<BroadcastChannel | null>(null);
  const snapshotRef = useRef<KaamigoDatabaseSnapshot>(snapshot);

  useEffect(() => {
    snapshotRef.current = snapshot;
  }, [snapshot]);

  const persistAndBroadcastLocal = useCallback(
    (next: KaamigoDatabaseSnapshot) => {
      snapshotRef.current = next;
      setSnapshot(next);
      if (typeof window === "undefined") return;
      try {
        window.localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage write error
      }
      if (channelRef.current) {
        const message: BroadcastPayload = {
          type: "SNAPSHOT_UPDATED",
          senderId: tabIdRef.current,
          snapshot: next,
        };
        channelRef.current.postMessage(message);
      }
    },
    []
  );

  const loadFromSupabase = useCallback(async (): Promise<boolean> => {
    if (!supabase) return false;
    try {
      const [techRes, bookingRes, walletRes, settingsRes] = await Promise.all([
        supabase.from("technicians").select("*").order("distance_km", { ascending: true }),
        supabase.from("bookings").select("*").order("created_at", { ascending: false }),
        supabase
          .from("wallet_transactions")
          .select("*")
          .order("created_at", { ascending: false }),
        supabase.from("demo_settings").select("*").eq("id", 1).maybeSingle(),
      ]);

      if (techRes.error) {
        throw techRes.error;
      }

      if (!techRes.data || techRes.data.length === 0) {
        // Auto-seed Supabase if empty
        const fresh = createSeedSnapshot(Date.now());
        await Promise.all([
          supabase.from("technicians").upsert(fresh.technicians),
          supabase
            .from("demo_settings")
            .upsert({ id: 1, demo_speed_mode: fresh.demo_settings.demo_speed_mode }),
          supabase.from("wallet_transactions").upsert(fresh.wallet_transactions),
        ]);
        setSnapshot(fresh);
        snapshotRef.current = fresh;
        return true;
      }

      const loaded: KaamigoDatabaseSnapshot = {
        technicians: (techRes.data as Technician[]).map((t) => ({
          ...t,
          rating: Number(t.rating),
          distance_km: Number(t.distance_km),
          cancellation_rate: Number(t.cancellation_rate),
        })),
        bookings: (bookingRes.data as Booking[]) ?? [],
        wallet_transactions: (walletRes.data as WalletTransaction[]) ?? [],
        demo_settings: settingsRes.data
          ? (settingsRes.data as DemoSettings)
          : { id: 1, demo_speed_mode: false },
      };

      setSnapshot(loaded);
      snapshotRef.current = loaded;
      return true;
    } catch (err) {
      console.warn(
        "[Kaamigo] Supabase unreachable or schema not initialized yet; falling back to local BroadcastChannel mode.",
        err
      );
      setSyncMode("local-broadcast");
      return false;
    }
  }, []);

  // Client hydration + realtime channel setup
  useEffect(() => {
    tabIdRef.current = `tab-${Math.random().toString(36).slice(2, 10)}`;

    let cleanupSupabase: (() => void) | undefined;

    const init = async () => {
      await Promise.resolve();
      setNowMs(Date.now());
      const client = supabase;
      if (isSupabaseConfigured && client) {
        const ok = await loadFromSupabase();
        if (ok) {
          const realtimeChannel = client
            .channel("kaamigo-expo-live")
            .on(
              "postgres_changes",
              { event: "*", schema: "public", table: "technicians" },
              () => void loadFromSupabase()
            )
            .on(
              "postgres_changes",
              { event: "*", schema: "public", table: "bookings" },
              () => void loadFromSupabase()
            )
            .on(
              "postgres_changes",
              { event: "*", schema: "public", table: "wallet_transactions" },
              () => void loadFromSupabase()
            )
            .on(
              "postgres_changes",
              { event: "*", schema: "public", table: "demo_settings" },
              () => void loadFromSupabase()
            )
            .subscribe();

          cleanupSupabase = () => {
            void client.removeChannel(realtimeChannel);
          };
          setIsHydrated(true);
          return;
        }
      }

      // LocalStorage + BroadcastChannel multi-tab sync
      const initialLocal = readLocalSnapshot();
      setSnapshot(initialLocal);
      snapshotRef.current = initialLocal;
      try {
        const rawDraft = window.sessionStorage.getItem(DRAFT_STORAGE_KEY);
        if (rawDraft) {
          const parsedDraft = JSON.parse(rawDraft) as Partial<CustomerBookingDraft>;
          setCustomerDraft((prev) => ({ ...prev, ...parsedDraft }));
        }
      } catch {
        // Ignore sessionStorage read issue
      }
      setIsHydrated(true);
    };

    void init();

    if (typeof window !== "undefined" && "BroadcastChannel" in window) {
      const bc = new BroadcastChannel(BROADCAST_CHANNEL_NAME);
      bc.onmessage = (event: MessageEvent<BroadcastPayload>) => {
        const payload = event.data;
        if (
          payload &&
          payload.type === "SNAPSHOT_UPDATED" &&
          payload.senderId !== tabIdRef.current
        ) {
          snapshotRef.current = payload.snapshot;
          setSnapshot(payload.snapshot);
        }
      };
      channelRef.current = bc;
    }

    const handleStorageEvent = (event: StorageEvent) => {
      if (event.key === LOCAL_STORAGE_KEY && event.newValue) {
        try {
          const parsed = JSON.parse(event.newValue) as KaamigoDatabaseSnapshot;
          snapshotRef.current = parsed;
          setSnapshot(parsed);
        } catch {
          // Ignore malformed storage payload
        }
      }
    };

    const handleWindowFocusSync = () => {
      if (!isSupabaseConfigured) {
        const latestLocal = readLocalSnapshot();
        snapshotRef.current = latestLocal;
        setSnapshot(latestLocal);
      }
    };

    window.addEventListener("storage", handleStorageEvent);
    window.addEventListener("focus", handleWindowFocusSync);

    return () => {
      cleanupSupabase?.();
      channelRef.current?.close();
      channelRef.current = null;
      window.removeEventListener("storage", handleStorageEvent);
      window.removeEventListener("focus", handleWindowFocusSync);
    };
  }, [loadFromSupabase]);

  // 1-second live clock & Ghost-Availability auto-expiry guard
  useEffect(() => {
    if (!isHydrated) return;

    const interval = window.setInterval(() => {
      if (document.visibilityState === "hidden") return;
      const currentNow = Date.now();
      setNowMs(currentNow);

      const current = snapshotRef.current;
      const expiredTechIds: string[] = [];

      for (const tech of current.technicians) {
        if (tech.status === "AVAILABLE" && tech.availability_expires_at) {
          const expiresMs = new Date(tech.availability_expires_at).getTime();
          if (expiresMs <= currentNow) {
            expiredTechIds.push(tech.id);
          }
        }
      }

      if (expiredTechIds.length > 0) {
        const updatedTechnicians = current.technicians.map((tech) =>
          expiredTechIds.includes(tech.id)
            ? { ...tech, status: "EXPIRED" as const }
            : tech
        );

        if (syncMode === "supabase" && supabase) {
          setSnapshot({ ...current, technicians: updatedTechnicians });
          for (const id of expiredTechIds) {
            void supabase
              .from("technicians")
              .update({ status: "EXPIRED" })
              .eq("id", id);
          }
        } else {
          persistAndBroadcastLocal({
            ...current,
            technicians: updatedTechnicians,
          });
        }
      }
    }, 1000);

    return () => window.clearInterval(interval);
  }, [isHydrated, persistAndBroadcastLocal, syncMode]);

  const updateTechnician = useCallback(
    async (id: string, patch: Partial<Technician>) => {
      const current = snapshotRef.current;
      const nextTechnicians = current.technicians.map((tech) =>
        tech.id === id ? { ...tech, ...patch } : tech
      );
      const nextSnapshot: KaamigoDatabaseSnapshot = {
        ...current,
        technicians: nextTechnicians,
      };

      if (syncMode === "supabase" && supabase) {
        setSnapshot(nextSnapshot);
        snapshotRef.current = nextSnapshot;
        await supabase.from("technicians").update(patch).eq("id", id);
      } else {
        persistAndBroadcastLocal(nextSnapshot);
      }
    },
    [persistAndBroadcastLocal, syncMode]
  );

  const checkInTechnician = useCallback(
    async (id: string) => {
      const durationMs = snapshotRef.current.demo_settings.demo_speed_mode
        ? DEMO_SPEED_AVAILABILITY_MS
        : REAL_AVAILABILITY_MS;
      const expiresIso = new Date(Date.now() + durationMs).toISOString();
      await updateTechnician(id, {
        status: "AVAILABLE",
        availability_expires_at: expiresIso,
        missed_pings: 0,
      });
    },
    [updateTechnician]
  );

  const setTechnicianOffline = useCallback(
    async (id: string) => {
      await updateTechnician(id, {
        status: "OFFLINE",
        availability_expires_at: null,
      });
    },
    [updateTechnician]
  );

  const createBooking = useCallback(
    async (booking: Booking) => {
      const current = snapshotRef.current;
      const nextSnapshot: KaamigoDatabaseSnapshot = {
        ...current,
        bookings: [booking, ...current.bookings],
      };

      if (syncMode === "supabase" && supabase) {
        setSnapshot(nextSnapshot);
        snapshotRef.current = nextSnapshot;
        await supabase.from("bookings").insert(booking);
      } else {
        persistAndBroadcastLocal(nextSnapshot);
      }
    },
    [persistAndBroadcastLocal, syncMode]
  );

  const updateBooking = useCallback(
    async (id: string, patch: Partial<Booking>) => {
      const current = snapshotRef.current;
      const nextBookings = current.bookings.map((b) =>
        b.id === id ? { ...b, ...patch } : b
      );
      const nextSnapshot: KaamigoDatabaseSnapshot = {
        ...current,
        bookings: nextBookings,
      };

      if (syncMode === "supabase" && supabase) {
        setSnapshot(nextSnapshot);
        snapshotRef.current = nextSnapshot;
        await supabase.from("bookings").update(patch).eq("id", id);
      } else {
        persistAndBroadcastLocal(nextSnapshot);
      }
    },
    [persistAndBroadcastLocal, syncMode]
  );

  const acceptBooking = useCallback(
    async (bookingId: string) => {
      const current = snapshotRef.current;
      const targetBooking = current.bookings.find((b) => b.id === bookingId);
      if (!targetBooking) return;

      const nextBookings = current.bookings.map((b) =>
        b.id === bookingId ? { ...b, status: "ACCEPTED" as const } : b
      );
      const nextTechnicians = current.technicians.map((t) =>
        t.id === targetBooking.technician_id
          ? { ...t, status: "BUSY" as const }
          : t
      );

      const nextSnapshot: KaamigoDatabaseSnapshot = {
        ...current,
        bookings: nextBookings,
        technicians: nextTechnicians,
      };

      if (syncMode === "supabase" && supabase) {
        setSnapshot(nextSnapshot);
        snapshotRef.current = nextSnapshot;
        await Promise.all([
          supabase
            .from("bookings")
            .update({ status: "ACCEPTED" })
            .eq("id", bookingId),
          targetBooking.technician_id
            ? supabase
                .from("technicians")
                .update({ status: "BUSY" })
                .eq("id", targetBooking.technician_id)
            : Promise.resolve(),
        ]);
      } else {
        persistAndBroadcastLocal(nextSnapshot);
      }
    },
    [persistAndBroadcastLocal, syncMode]
  );

  const declineOrMissBooking = useCallback(
    async (bookingId: string): Promise<DeclinePingResult> => {
      const current = snapshotRef.current;
      const targetBooking = current.bookings.find((b) => b.id === bookingId);
      if (!targetBooking) {
        return { missedPings: 0, putOnCooldown: false };
      }

      const tech = current.technicians.find(
        (t) => t.id === targetBooking.technician_id
      );
      const nextMissedPings = (tech?.missed_pings ?? 0) + 1;
      const putOnCooldown = nextMissedPings >= 2;

      const nextBookings = current.bookings.map((b) =>
        b.id === bookingId ? { ...b, status: "CANCELLED" as const } : b
      );

      const nextTechnicians = current.technicians.map((t) => {
        if (t.id !== targetBooking.technician_id) return t;
        return {
          ...t,
          missed_pings: nextMissedPings,
          status: putOnCooldown ? ("OFFLINE" as const) : t.status,
          availability_expires_at: putOnCooldown
            ? null
            : t.availability_expires_at,
        };
      });

      const nextSnapshot: KaamigoDatabaseSnapshot = {
        ...current,
        bookings: nextBookings,
        technicians: nextTechnicians,
      };

      if (syncMode === "supabase" && supabase) {
        setSnapshot(nextSnapshot);
        snapshotRef.current = nextSnapshot;
        await Promise.all([
          supabase
            .from("bookings")
            .update({ status: "CANCELLED" })
            .eq("id", bookingId),
          tech
            ? supabase
                .from("technicians")
                .update({
                  missed_pings: nextMissedPings,
                  ...(putOnCooldown
                    ? { status: "OFFLINE", availability_expires_at: null }
                    : {}),
                })
                .eq("id", tech.id)
            : Promise.resolve(),
        ]);
      } else {
        persistAndBroadcastLocal(nextSnapshot);
      }

      return { missedPings: nextMissedPings, putOnCooldown };
    },
    [persistAndBroadcastLocal, syncMode]
  );

  const cancelBookingBeforeOtp = useCallback(
    async (bookingId: string) => {
      const current = snapshotRef.current;
      const targetBooking = current.bookings.find((b) => b.id === bookingId);
      if (!targetBooking) return;

      const durationMs = current.demo_settings.demo_speed_mode
        ? DEMO_SPEED_AVAILABILITY_MS
        : REAL_AVAILABILITY_MS;
      const fallbackExpiresIso = new Date(Date.now() + durationMs).toISOString();

      const nextBookings = current.bookings.map((b) =>
        b.id === bookingId
          ? { ...b, status: "CANCELLED" as const, wallet_deducted: false }
          : b
      );

      let restoredExpiresIso: string | null = null;
      const nextTechnicians = current.technicians.map((t) => {
        if (t.id !== targetBooking.technician_id) return t;
        const hasValidFutureWindow =
          t.availability_expires_at !== null &&
          new Date(t.availability_expires_at).getTime() > Date.now() + 5000;
        restoredExpiresIso = hasValidFutureWindow
          ? t.availability_expires_at
          : fallbackExpiresIso;
        return {
          ...t,
          status: "AVAILABLE" as const,
          availability_expires_at: restoredExpiresIso,
        };
      });

      const nextSnapshot: KaamigoDatabaseSnapshot = {
        ...current,
        bookings: nextBookings,
        technicians: nextTechnicians,
      };

      if (syncMode === "supabase" && supabase) {
        setSnapshot(nextSnapshot);
        snapshotRef.current = nextSnapshot;
        await Promise.all([
          supabase
            .from("bookings")
            .update({ status: "CANCELLED", wallet_deducted: false })
            .eq("id", bookingId),
          targetBooking.technician_id
            ? supabase
                .from("technicians")
                .update({
                  status: "AVAILABLE",
                  availability_expires_at:
                    restoredExpiresIso ?? fallbackExpiresIso,
                })
                .eq("id", targetBooking.technician_id)
            : Promise.resolve(),
        ]);
      } else {
        persistAndBroadcastLocal(nextSnapshot);
      }
    },
    [persistAndBroadcastLocal, syncMode]
  );

  const verifyStartOtpAndDeductFee = useCallback(
    async (
      bookingId: string,
      enteredOtp: string
    ): Promise<StartOtpVerificationResult> => {
      const current = snapshotRef.current;
      const targetBooking = current.bookings.find((b) => b.id === bookingId);
      if (!targetBooking) {
        return { ok: false, error: "Booking not found." };
      }

      const cleanOtp = enteredOtp.replace(/\D/g, "").trim();
      if (cleanOtp !== targetBooking.start_otp) {
        return {
          ok: false,
          error:
            "Incorrect 4-digit Start OTP. Enter the code displayed on the Customer App.",
        };
      }

      const tech = current.technicians.find(
        (t) => t.id === targetBooking.technician_id
      );
      if (!tech) {
        return { ok: false, error: "Assigned technician not found." };
      }

      if (targetBooking.wallet_deducted) {
        return {
          ok: true,
          previousBalance: tech.wallet_balance,
          newBalance: tech.wallet_balance,
          deductedAmount: 0,
        };
      }

      const fee = targetBooking.platform_fee_tech || 30;
      if (tech.wallet_balance < fee) {
        return {
          ok: false,
          error: `Wallet balance (₹${tech.wallet_balance}) is below ₹${fee}. Recharge wallet via UPI first.`,
        };
      }

      const previousBalance = tech.wallet_balance;
      const newBalance = previousBalance - fee;
      const nowIso = new Date().toISOString();

      const walletTx: WalletTransaction = {
        id: `wtx-${Date.now().toString(36)}-${bookingId.toLowerCase()}`,
        technician_id: tech.id,
        booking_id: bookingId,
        amount: -fee,
        balance_after: newBalance,
        description: `Flat ₹${fee} job fee deducted (Start OTP verified) — 0% labor cut`,
        created_at: nowIso,
      };

      const nextBookings = current.bookings.map((b) =>
        b.id === bookingId
          ? {
              ...b,
              status: "IN_PROGRESS" as const,
              otp_verified_at: nowIso,
              wallet_deducted: true,
            }
          : b
      );

      const nextTechnicians = current.technicians.map((t) =>
        t.id === tech.id
          ? {
              ...t,
              status: "BUSY" as const,
              wallet_balance: newBalance,
            }
          : t
      );

      const nextSnapshot: KaamigoDatabaseSnapshot = {
        ...current,
        bookings: nextBookings,
        technicians: nextTechnicians,
        wallet_transactions: [walletTx, ...current.wallet_transactions],
      };

      if (syncMode === "supabase" && supabase) {
        setSnapshot(nextSnapshot);
        snapshotRef.current = nextSnapshot;
        await Promise.all([
          supabase
            .from("bookings")
            .update({
              status: "IN_PROGRESS",
              otp_verified_at: nowIso,
              wallet_deducted: true,
            })
            .eq("id", bookingId),
          supabase
            .from("technicians")
            .update({
              status: "BUSY",
              wallet_balance: newBalance,
            })
            .eq("id", tech.id),
          supabase.from("wallet_transactions").insert(walletTx),
        ]);
      } else {
        persistAndBroadcastLocal(nextSnapshot);
      }

      return {
        ok: true,
        previousBalance,
        newBalance,
        deductedAmount: fee,
      };
    },
    [persistAndBroadcastLocal, syncMode]
  );

  const recordWalletTransaction = useCallback(
    async (
      txInput: Omit<WalletTransaction, "id" | "created_at"> & {
        id?: string;
        created_at?: string;
      }
    ) => {
      const current = snapshotRef.current;
      const tx: WalletTransaction = {
        id: txInput.id ?? `wtx-${Date.now().toString(36)}`,
        created_at: txInput.created_at ?? new Date().toISOString(),
        technician_id: txInput.technician_id,
        booking_id: txInput.booking_id,
        amount: txInput.amount,
        balance_after: txInput.balance_after,
        description: txInput.description,
      };

      const nextTechnicians = current.technicians.map((t) =>
        t.id === tx.technician_id ? { ...t, wallet_balance: tx.balance_after } : t
      );

      const nextSnapshot: KaamigoDatabaseSnapshot = {
        ...current,
        technicians: nextTechnicians,
        wallet_transactions: [tx, ...current.wallet_transactions],
      };

      if (syncMode === "supabase" && supabase) {
        setSnapshot(nextSnapshot);
        snapshotRef.current = nextSnapshot;
        await Promise.all([
          supabase.from("wallet_transactions").insert(tx),
          supabase
            .from("technicians")
            .update({ wallet_balance: tx.balance_after })
            .eq("id", tx.technician_id),
        ]);
      } else {
        persistAndBroadcastLocal(nextSnapshot);
      }
    },
    [persistAndBroadcastLocal, syncMode]
  );

  const setDemoSpeedMode = useCallback(
    async (enabled: boolean) => {
      const current = snapshotRef.current;
      const nextSettings: DemoSettings = {
        ...current.demo_settings,
        id: 1,
        demo_speed_mode: enabled,
        updated_at: new Date().toISOString(),
      };
      const nextSnapshot: KaamigoDatabaseSnapshot = {
        ...current,
        demo_settings: nextSettings,
      };

      if (syncMode === "supabase" && supabase) {
        setSnapshot(nextSnapshot);
        snapshotRef.current = nextSnapshot;
        await supabase
          .from("demo_settings")
          .upsert({ id: 1, demo_speed_mode: enabled, updated_at: nextSettings.updated_at });
      } else {
        persistAndBroadcastLocal(nextSnapshot);
      }
    },
    [persistAndBroadcastLocal, syncMode]
  );

  const submitDigitalBill = useCallback(
    async (bookingId: string, bill: DigitalBillPayload) => {
      const current = snapshotRef.current;
      const patch: Partial<Booking> = {
        status: "BILLED",
        labor_amount: Math.max(0, Math.round(bill.labor_amount)),
        parts_amount: Math.max(0, Math.round(bill.parts_amount)),
        receipt_photo_url: bill.receipt_photo_url,
        hardware_shop_name: bill.hardware_shop_name,
        hardware_bill_no: bill.hardware_bill_no,
      };

      const nextBookings = current.bookings.map((b) =>
        b.id === bookingId ? { ...b, ...patch } : b
      );
      const nextSnapshot: KaamigoDatabaseSnapshot = {
        ...current,
        bookings: nextBookings,
      };

      if (syncMode === "supabase" && supabase) {
        setSnapshot(nextSnapshot);
        snapshotRef.current = nextSnapshot;
        await supabase.from("bookings").update(patch).eq("id", bookingId);
      } else {
        persistAndBroadcastLocal(nextSnapshot);
      }
    },
    [persistAndBroadcastLocal, syncMode]
  );

  const completeBookingPayment = useCallback(
    async (bookingId: string, paymentMethod: "UPI" | "CASH") => {
      const current = snapshotRef.current;
      const targetBooking = current.bookings.find((b) => b.id === bookingId);
      if (!targetBooking) return;

      const FIFTEEN_DAYS_MS = 15 * 24 * 60 * 60 * 1000;
      const warrantyExpiresIso = new Date(
        Date.now() + FIFTEEN_DAYS_MS
      ).toISOString();

      const durationMs = current.demo_settings.demo_speed_mode
        ? DEMO_SPEED_AVAILABILITY_MS
        : REAL_AVAILABILITY_MS;
      const fallbackExpiresIso = new Date(Date.now() + durationMs).toISOString();

      const nextBookings = current.bookings.map((b) =>
        b.id === bookingId
          ? {
              ...b,
              status: "COMPLETED" as const,
              payment_method: paymentMethod,
              warranty_expires_at: warrantyExpiresIso,
            }
          : b
      );

      let restoredExpiresIso: string | null = null;
      let nextCompletedJobs: number | null = null;

      const nextTechnicians = current.technicians.map((t) => {
        if (t.id !== targetBooking.technician_id) return t;
        const hasValidFutureWindow =
          t.availability_expires_at !== null &&
          new Date(t.availability_expires_at).getTime() > Date.now() + 5000;
        restoredExpiresIso = hasValidFutureWindow
          ? t.availability_expires_at
          : fallbackExpiresIso;
        nextCompletedJobs =
          targetBooking.status === "COMPLETED"
            ? t.completed_jobs
            : t.completed_jobs + 1;

        return {
          ...t,
          status: "AVAILABLE" as const,
          availability_expires_at: restoredExpiresIso,
          completed_jobs: nextCompletedJobs,
        };
      });

      const nextSnapshot: KaamigoDatabaseSnapshot = {
        ...current,
        bookings: nextBookings,
        technicians: nextTechnicians,
      };

      if (syncMode === "supabase" && supabase) {
        setSnapshot(nextSnapshot);
        snapshotRef.current = nextSnapshot;
        await Promise.all([
          supabase
            .from("bookings")
            .update({
              status: "COMPLETED",
              payment_method: paymentMethod,
              warranty_expires_at: warrantyExpiresIso,
            })
            .eq("id", bookingId),
          targetBooking.technician_id
            ? supabase
                .from("technicians")
                .update({
                  status: "AVAILABLE",
                  availability_expires_at:
                    restoredExpiresIso ?? fallbackExpiresIso,
                  ...(nextCompletedJobs !== null
                    ? { completed_jobs: nextCompletedJobs }
                    : {}),
                })
                .eq("id", targetBooking.technician_id)
            : Promise.resolve(),
        ]);
      } else {
        persistAndBroadcastLocal(nextSnapshot);
      }
    },
    [persistAndBroadcastLocal, syncMode]
  );

  const submitBookingRating = useCallback(
    async (bookingId: string, rating: number, review: string) => {
      const current = snapshotRef.current;
      const clampedRating = Math.min(5, Math.max(1, Math.round(rating)));
      const trimmedReview = review.trim();

      const nextBookings = current.bookings.map((b) =>
        b.id === bookingId
          ? {
              ...b,
              customer_rating: clampedRating,
              customer_review: trimmedReview || null,
            }
          : b
      );
      const nextSnapshot: KaamigoDatabaseSnapshot = {
        ...current,
        bookings: nextBookings,
      };

      if (syncMode === "supabase" && supabase) {
        setSnapshot(nextSnapshot);
        snapshotRef.current = nextSnapshot;
        await supabase
          .from("bookings")
          .update({
            customer_rating: clampedRating,
            customer_review: trimmedReview || null,
          })
          .eq("id", bookingId);
      } else {
        persistAndBroadcastLocal(nextSnapshot);
      }
    },
    [persistAndBroadcastLocal, syncMode]
  );

  const updateCustomerDraft = useCallback(
    (patch: Partial<CustomerBookingDraft>) => {
      setCustomerDraft((prev) => {
        const next = { ...prev, ...patch };
        if (typeof window !== "undefined") {
          try {
            window.sessionStorage.setItem(
              DRAFT_STORAGE_KEY,
              JSON.stringify(next)
            );
          } catch {
            // Ignore quota errors for very large photos
          }
        }
        return next;
      });
    },
    []
  );

  const resetCustomerDraft = useCallback(() => {
    setCustomerDraft(INITIAL_CUSTOMER_DRAFT);
    if (typeof window !== "undefined") {
      try {
        window.sessionStorage.removeItem(DRAFT_STORAGE_KEY);
      } catch {
        // Ignore storage error
      }
    }
  }, []);

  const triggerGhostExpiryCountdown = useCallback(
    async (techId?: string): Promise<Technician | null> => {
      const current = snapshotRef.current;
      let target: Technician | undefined;

      if (techId) {
        target = current.technicians.find((t) => t.id === techId);
      } else {
        // Prefer an idle AVAILABLE non-live Electrical pro first (e.g. Imran Shaikh)
        // so the demo visibly triggers on the default Electrical shortlist without disrupting Ramesh!
        target =
          current.technicians.find(
            (t) =>
              !t.is_demo_live_pro &&
              t.trade === "Electrical" &&
              t.status === "AVAILABLE"
          ) ??
          current.technicians.find(
            (t) => !t.is_demo_live_pro && t.status === "AVAILABLE"
          ) ??
          current.technicians.find((t) => t.status === "AVAILABLE") ??
          current.technicians.find((t) => !t.is_demo_live_pro) ??
          current.technicians[0];
      }

      if (!target) return null;

      // 5.4s so the live 1-second ticker visibly counts 00:05 -> 00:04 -> ... -> 00:00 -> EXPIRED
      const expiresIso = new Date(Date.now() + 5400).toISOString();
      await updateTechnician(target.id, {
        status: "AVAILABLE",
        availability_expires_at: expiresIso,
      });

      return {
        ...target,
        status: "AVAILABLE",
        availability_expires_at: expiresIso,
      };
    },
    [updateTechnician]
  );

  const resetDemoData = useCallback(async () => {
    const fresh = createSeedSnapshot(Date.now());
    resetCustomerDraft();

    if (syncMode === "supabase" && supabase) {
      setSnapshot(fresh);
      snapshotRef.current = fresh;
      await supabase.from("wallet_transactions").delete().neq("id", "");
      await supabase.from("bookings").delete().neq("id", "");
      await Promise.all([
        supabase.from("technicians").upsert(fresh.technicians),
        supabase.from("wallet_transactions").upsert(fresh.wallet_transactions),
        supabase
          .from("demo_settings")
          .upsert({ id: 1, demo_speed_mode: false, updated_at: new Date().toISOString() }),
      ]);
    } else {
      persistAndBroadcastLocal(fresh);
    }
  }, [persistAndBroadcastLocal, resetCustomerDraft, syncMode]);

  const liveDemoPro = useMemo(() => {
    return (
      snapshot.technicians.find((t) => t.is_demo_live_pro) ??
      snapshot.technicians[0]
    );
  }, [snapshot.technicians]);

  const value = useMemo<KaamigoStoreContextValue>(
    () => ({
      technicians: snapshot.technicians,
      bookings: snapshot.bookings,
      walletTransactions: snapshot.wallet_transactions,
      demoSettings: snapshot.demo_settings,
      liveDemoPro,
      syncMode,
      isHydrated,
      updateTechnician,
      checkInTechnician,
      setTechnicianOffline,
      createBooking,
      updateBooking,
      acceptBooking,
      declineOrMissBooking,
      cancelBookingBeforeOtp,
      verifyStartOtpAndDeductFee,
      submitDigitalBill,
      completeBookingPayment,
      submitBookingRating,
      recordWalletTransaction,
      setDemoSpeedMode,
      triggerGhostExpiryCountdown,
      resetDemoData,
      customerDraft,
      updateCustomerDraft,
      resetCustomerDraft,
    }),
    [
      snapshot,
      liveDemoPro,
      syncMode,
      isHydrated,
      updateTechnician,
      checkInTechnician,
      setTechnicianOffline,
      createBooking,
      updateBooking,
      acceptBooking,
      declineOrMissBooking,
      cancelBookingBeforeOtp,
      verifyStartOtpAndDeductFee,
      submitDigitalBill,
      completeBookingPayment,
      submitBookingRating,
      recordWalletTransaction,
      setDemoSpeedMode,
      triggerGhostExpiryCountdown,
      resetDemoData,
      customerDraft,
      updateCustomerDraft,
      resetCustomerDraft,
    ]
  );

  return (
    <KaamigoStoreContext.Provider value={value}>
      <KaamigoClockContext.Provider value={nowMs}>
        {children}
      </KaamigoClockContext.Provider>
    </KaamigoStoreContext.Provider>
  );
}

export function useKaamigoStore(): KaamigoStoreContextValue {
  const ctx = useContext(KaamigoStoreContext);
  if (!ctx) {
    throw new Error("useKaamigoStore must be used inside KaamigoProvider");
  }
  return ctx;
}

export function useKaamigoClock(): number {
  return useContext(KaamigoClockContext);
}
