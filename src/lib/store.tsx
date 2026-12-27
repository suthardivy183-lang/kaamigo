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
import {validRules, defaults, type OfficeCommand} from "@/lib/operations";
import type {ServiceRules} from "@/types/kaamigo";
import { dispatchLocal, pinKey, sendCommand } from "@/lib/booking-client";
import { available, type DispatchCommand, type DigitalBillPayload, type RequestDetails } from "@/lib/dispatch";
import { jobPoint } from "@/lib/geo";
import { createSeedSnapshot } from "@/data/seed";
import { buildApplication, canWork, reviewApplication, type Applicant, type ApplicationInput } from "@/lib/onboarding";
import type { ApplicationStatus } from "@/types/kaamigo";
import { isSupabaseConfigured, supabase } from "@/lib/supabase";
import type {
  Booking,
  QuickMessage,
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

type ApplicationAction =
  | { input: ApplicationInput; id?: string }
  | { id: string; status: ApplicationStatus; reason?: string };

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

export type { DigitalBillPayload } from "@/lib/dispatch";

export interface KaamigoStoreContextValue {
  applicants: Applicant[];
  saveApplication: (action: ApplicationAction) => Promise<Applicant>;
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
  createBooking: (details: RequestDetails) => Promise<string>;
  acceptBooking: (bookingId: string, partner: string) => Promise<void>;
  declineOrMissBooking: (bookingId: string, partner: string) => Promise<DeclinePingResult>;
  cancelBookingBeforeOtp: (bookingId: string) => Promise<void>;
  verifyStartOtpAndDeductFee: (
    bookingId: string,
    partner: string,
    enteredOtp: string
  ) => Promise<StartOtpVerificationResult>;
  sendSignal: (id:string, partner:string, kind:QuickMessage | "REWORK")=>Promise<void>;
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
  office: (cmd:OfficeCommand)=>Promise<void>;
  saveRules: (rules:ServiceRules)=>Promise<void>;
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
    (next: KaamigoDatabaseSnapshot, requireStorage = false) => {
      if (typeof window === "undefined") return;
      try {
        window.localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(next));
      } catch {
        if (requireStorage) throw new Error("Could not save. Free browser storage or remove the photo and retry.");
      }
      snapshotRef.current = next;
      setSnapshot(next);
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
          !isSupabaseConfigured && payload &&
          payload.type === "SNAPSHOT_UPDATED" &&
          payload.senderId !== tabIdRef.current
        ) {
          const latest = readLocalSnapshot();
          snapshotRef.current = latest;
          setSnapshot(latest);
        }
      };
      channelRef.current = bc;
    }

    const handleStorageEvent = (event: StorageEvent) => {
      if (!isSupabaseConfigured && event.key === LOCAL_STORAGE_KEY && event.newValue) {
        try {
          const parsed = readLocalSnapshot();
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
              .eq("id", id).eq("status","AVAILABLE").lte("availability_expires_at",new Date(currentNow).toISOString());
          }
        } else {
          const latest = readLocalSnapshot();
          persistAndBroadcastLocal({
            ...latest,
            technicians: latest.technicians.map(t => t.status === "AVAILABLE" &&
              Date.parse(t.availability_expires_at ?? "") <= currentNow ? {...t,status:"EXPIRED"} : t),
          });
        }
      }
    }, 1000);

    return () => window.clearInterval(interval);
  }, [isHydrated, persistAndBroadcastLocal, syncMode]);

  const saveApplication = useCallback(async (action: ApplicationAction) => {
    const cloud = syncMode === "supabase" ? supabase : null;
    if (isSupabaseConfigured && !cloud) {
      throw new Error("The partner database is unavailable. Reconnect and reload before trying again.");
    }
    const current = cloud ? snapshotRef.current : readLocalSnapshot();
    const previous = current.technicians.find(t => t.id === action.id);
    let next: Applicant;
    if ("input" in action) {
      next = buildApplication(action.input, current.technicians, action.id);
    } else {
      if (!previous?.application) throw new Error("Application no longer available.");
      if (action.status === "SUSPENDED" && (previous.status === "BUSY" || current.bookings.some(
        b => b.technician_id === action.id && b.status !== "CANCELLED" && b.status !== "COMPLETED"
      ))) throw new Error("Resolve outstanding jobs before suspending this partner.");
      next = reviewApplication({ ...previous, application: previous.application }, action.status, action.reason);
    }
    if (cloud) {
      const table = cloud.from("technicians");
      const changes = "input" in action ? next : {
        application: next.application, verified: next.verified,
        status: next.status, availability_expires_at: null,
      };
      const query = previous?.application
        ? table.update(changes).eq("id", next.id).eq("application->>status", previous.application.status)
            .neq("status", "BUSY")
        : table.insert(next);
      const { error, data } = await query.select("id").maybeSingle();
      if (error?.code === "23505") throw new Error("This mobile number is already registered.");
      if (error) throw new Error("Could not save the application. Check the connection and Supabase onboarding migration.");
      await loadFromSupabase();
      if (!data) throw new Error("This profile changed. Review the latest details and try again.");
    } else {
      persistAndBroadcastLocal({
        ...current,
        technicians: previous
          ? current.technicians.map(t => t.id === next.id ? next : t)
          : [...current.technicians, next],
      }, true);
    }
    return next;
  }, [loadFromSupabase, persistAndBroadcastLocal, syncMode]);

  const updateTechnician = useCallback(
    async (id: string, patch: Partial<Technician>) => {
      const current = syncMode === "local-broadcast" ? readLocalSnapshot() : snapshotRef.current;
      const target = current.technicians.find(t => t.id === id);
      if (!target || !canWork(target) || (target.status === "BUSY" && patch.status)) return;
      const nextTechnicians = current.technicians.map((tech) =>
        tech.id === id ? { ...tech, ...patch } : tech
      );
      const nextSnapshot: KaamigoDatabaseSnapshot = {
        ...current,
        technicians: nextTechnicians,
      };

      if (syncMode === "supabase" && supabase) {
        const {error, data} = await supabase.from("technicians").update(patch).eq("id", id).neq("status","BUSY").select("id").maybeSingle();
        if (error || !data) throw new Error("Could not update duty status. Refresh and try again.");
        await loadFromSupabase();
      } else {
        persistAndBroadcastLocal(nextSnapshot);
      }
    },
    [loadFromSupabase, persistAndBroadcastLocal, syncMode]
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

  const dispatch = useCallback(async (cmd: DispatchCommand) => {
    if (!isSupabaseConfigured) {
      return dispatchLocal(cmd, readLocalSnapshot, state => persistAndBroadcastLocal(state, true));
    }
    if (syncMode !== "supabase") throw new Error("Booking database unavailable. Reconnect and reload.");
    try {
      const result = await sendCommand(cmd);
      if (result.pin) localStorage.setItem(pinKey(result.id), result.pin);
      return result;
    } finally {
      await loadFromSupabase();
    }
  }, [loadFromSupabase, persistAndBroadcastLocal, syncMode]);

  // Multiple tabs may observe the same deadline. The transition checks the
  // offered technician again inside the transaction before moving the request.
  useEffect(() => {
    if (!isHydrated) return;
    let pending = false;
    const sweep = async () => {
      if (pending || document.visibilityState === "hidden") return;
      const { bookings, technicians } = snapshotRef.current;
      const now = Date.now();
      const due = bookings.filter(b => {
        if (b.status !== "REQUESTED" || !b.technician_id || !b.offer_expires_at) return false;
        const pro = technicians.find(t => t.id === b.technician_id);
        return Date.parse(b.offer_expires_at) <= now || !pro || !available(pro, jobPoint(b), now,b.platform_fee_tech,b.area_km??defaults.areaKm);
      });
      pending = true;
      try {
        for (const b of due) {
          await dispatch({action:"expire", id:b.id, partner:b.technician_id!});
        }
      } catch (error) {
        console.warn("Offer refresh pending", error);
      } finally { pending = false; }
    };
    const timer = window.setInterval(sweep, 1000);
    window.addEventListener("focus",sweep);
    return () => { window.clearInterval(timer); window.removeEventListener("focus",sweep); };
  }, [dispatch,isHydrated]);

  const createBooking = useCallback(async (details: RequestDetails) => {
    const result = await dispatch({action:"request",details});
    return result.id;
  }, [dispatch]);

  const acceptBooking = useCallback(async (id: string, partner: string) => {
    await dispatch({action:"accept",id,partner});
  }, [dispatch]);

  const declineOrMissBooking = useCallback(async (id:string, partner:string) => {
    const {missedPings = 0} = await dispatch({action:"decline",id,partner});
    return { missedPings, putOnCooldown:missedPings >= 2 };
  }, [dispatch]);

  const cancelBookingBeforeOtp = useCallback(async (id:string) => {
    await dispatch({action:"cancel",id});
  }, [dispatch]);

  const verifyStartOtpAndDeductFee = useCallback(async (id:string,partner:string,pin:string) => {
    try {
      const { previousBalance,deductedAmount } = await dispatch({action:"start",id,partner,pin});
      if (previousBalance === undefined || deductedAmount===undefined) throw new Error("Could not confirm the start fee.");
      return { ok:true, previousBalance, newBalance:previousBalance - deductedAmount, deductedAmount };
    } catch (err) {
      return { ok:false, error:err instanceof Error ? err.message : "Could not start the job." };
    }
  }, [dispatch]);

  const recordWalletTransaction = useCallback(
    async (
      txInput: Omit<WalletTransaction, "id" | "created_at"> & {
        id?: string;
        created_at?: string;
      }
    ) => {
      const current = syncMode === "local-broadcast" ? readLocalSnapshot() : snapshotRef.current;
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

  const office=useCallback(async(cmd:OfficeCommand)=>{await dispatch(cmd);},[dispatch]);
  const saveRules=useCallback(async(rules:ServiceRules)=>{
    if(!validRules(rules))throw new Error("Fees must be whole rupees from 1 to 500. Select a service area.");
    if(isSupabaseConfigured){
      if(syncMode!=="supabase")throw new Error("Reconnect to the booking database.");
      const res=await fetch("/api/service-rules",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(rules)});
      if(!res.ok)throw new Error(res.status===403?"Cloud admin changes are disabled.":"Settings could not be saved.");
      await loadFromSupabase();
      return;
    }
    await navigator.locks.request("kaamigo-dispatch",()=>{
      const current=readLocalSnapshot();
      persistAndBroadcastLocal({...current,demo_settings:{...current.demo_settings,service_rules:rules}},true);
    });
  },[loadFromSupabase,persistAndBroadcastLocal,syncMode]);
  const setDemoSpeedMode = useCallback(
    async (enabled: boolean) => {
      const current = syncMode === "local-broadcast" ? readLocalSnapshot() : snapshotRef.current;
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

  const sendSignal = useCallback(async (id:string, partner:string, kind:QuickMessage | "REWORK") => {
    await dispatch({action:"signal",id,partner,kind});
  }, [dispatch]);

  const submitDigitalBill = useCallback(async (id:string, bill: DigitalBillPayload) => {
    const partner = snapshotRef.current.bookings.find(b=>b.id===id)?.technician_id;
    if (!partner) throw new Error("Booking no longer available.");
    await dispatch({action:"bill",id,partner,bill});
  }, [dispatch]);

  const completeBookingPayment = useCallback(async (id:string, method:"UPI" | "CASH") => {
    const partner = snapshotRef.current.bookings.find(b=>b.id===id)?.technician_id;
    if (!partner) throw new Error("Booking no longer available.");
    await dispatch({action:"pay",id,partner,method});
  }, [dispatch]);

  const submitBookingRating = useCallback(
    async (bookingId: string, rating: number, review: string) => {
      const current = syncMode === "local-broadcast" ? readLocalSnapshot() : snapshotRef.current;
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
      const current = syncMode === "local-broadcast" ? readLocalSnapshot() : snapshotRef.current;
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

      if (!target || !canWork(target) || target.status === "BUSY") return null;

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
    [syncMode, updateTechnician]
  );

  const resetDemoData = useCallback(async () => {
    const fresh = createSeedSnapshot(Date.now());
    const resetFields = {
      status: "OFFLINE" as const,
      availability_expires_at: null,
      wallet_balance: 0,
      completed_jobs: 0,
      missed_pings: 0,
      cancellation_rate: 0,
      rating: 0,
    };
    const partners = snapshotRef.current.technicians
      .filter(t => t.application)
      .map(t => ({ ...t, ...resetFields }));
    fresh.technicians.push(...partners);
    resetCustomerDraft();

    if (syncMode === "supabase" && supabase) {
      setSnapshot(fresh);
      snapshotRef.current = fresh;
      await supabase.from("wallet_transactions").delete().neq("id", "");
      await supabase.from("bookings").delete().neq("id", "");
      await Promise.all([
        supabase.from("technicians").upsert(fresh.technicians.filter(t => !t.application)),
        supabase.from("technicians").update(resetFields).not("application", "is", null),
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
      technicians: snapshot.technicians.filter(canWork),
      applicants: snapshot.technicians.filter((t): t is Applicant => !!t.application),
      saveApplication,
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
      acceptBooking,
      declineOrMissBooking,
      cancelBookingBeforeOtp,
      verifyStartOtpAndDeductFee,
      sendSignal,
      submitDigitalBill,
      completeBookingPayment,
      submitBookingRating,
      recordWalletTransaction,
      office,
      saveRules,
      setDemoSpeedMode,
      triggerGhostExpiryCountdown,
      resetDemoData,
      customerDraft,
      updateCustomerDraft,
      resetCustomerDraft,
    }),
    [
      snapshot,
      saveApplication,
      liveDemoPro,
      syncMode,
      isHydrated,
      updateTechnician,
      checkInTechnician,
      setTechnicianOffline,
      createBooking,
      acceptBooking,
      declineOrMissBooking,
      cancelBookingBeforeOtp,
      verifyStartOtpAndDeductFee,
      sendSignal,
      submitDigitalBill,
      completeBookingPayment,
      submitBookingRating,
      recordWalletTransaction,
      office,
      saveRules,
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

export function useServiceRules(){
 return useKaamigoStore().demoSettings.service_rules??defaults;
}
