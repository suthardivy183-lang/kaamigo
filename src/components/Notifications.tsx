"use client";

import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { Bell, ChevronRight, X } from "lucide-react";
import { toast } from "sonner";
import { deviceId } from "@/lib/booking-client";
import { devicePayload, notices, type Notice } from "@/lib/notifications";
import { useKaamigoClock, useKaamigoStore } from "@/lib/store";
import type { Booking } from "@/types/kaamigo";

const BellContext = createContext({ unread: 0, open: () => {} });
export function AlertBell({ dark = false }: { dark?: boolean }) {
  const { unread, open } = useContext(BellContext);
  return (
    <button
      type="button"
      onClick={open}
      aria-label={`Notifications, ${unread} unread`}
      className={`relative grid size-10 shrink-0 place-items-center rounded-full shadow-sm ${dark ? "bg-black/35 text-white backdrop-blur-md" : "border border-black/5 bg-white text-zinc-900"}`}
    >
      <Bell size={18} />
      {unread > 0 && (
        <span className="absolute -right-1 -top-1 rounded-full bg-rose-600 px-1.5 text-[10px] font-bold leading-4 text-white ring-1 ring-white">
          {unread > 99 ? "99+" : unread}
        </span>
      )}
    </button>
  );
}

function subscribe(callback: () => void) {
  window.addEventListener("storage", callback);
  window.addEventListener("kaamigo-settings", callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener("kaamigo-settings", callback);
  };
}
function usePreference(key: string) {
  const value = useSyncExternalStore(
    subscribe,
    () => localStorage.getItem(key) ?? "",
    () => "",
  );
  return [
    value,
    (next: string) => {
      localStorage.setItem(key, next);
      window.dispatchEvent(new Event("kaamigo-settings"));
    },
  ] as const;
}

const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
async function updateDevice(
  action: "enable" | "disable",
  partner?: string,
  subscription?: PushSubscription,
) {
  const res = await fetch("/api/notifications", {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-kaamigo-device": deviceId() },
    body: JSON.stringify({ action, partner, subscription }),
    signal: AbortSignal.timeout(12000),
  });
  if (!res.ok)
    throw new Error("Could not save push settings. Check the server configuration and try again.");
}

function DeviceSettings({
  partner,
  mode,
  save,
}: {
  partner?: string;
  mode: string;
  save: (value: string) => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const { syncMode } = useKaamigoStore();
  const push = Boolean(publicKey && syncMode === "supabase");
  async function toggle() {
    setError("");
    setBusy(true);
    try {
      if (mode) {
        if (mode === "push") await updateDevice("disable", partner);
        save("");
        return;
      }
      if (!window.isSecureContext || !("Notification" in window) || !("serviceWorker" in navigator))
        throw new Error(
          "Device alerts need a supported browser on HTTPS or localhost. Your inbox still works.",
        );
      if ((await Notification.requestPermission()) !== "granted")
        throw new Error(
          "Alerts are off. Allow notifications in your browser settings to enable them.",
        );
      await navigator.serviceWorker.register("/sw.js");
      const registration = await navigator.serviceWorker.ready;
      if (push && publicKey) {
        if (!registration.pushManager) throw new Error("Web Push is unavailable on this device.");
        const sub =
          (await registration.pushManager.getSubscription()) ??
          (await registration.pushManager.subscribe({
            userVisibleOnly: true,
            applicationServerKey: publicKey,
          }));
        await updateDevice("enable", partner, sub);
      }
      save(push ? "push" : "tab");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update alerts. Try again.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="rounded-2xl bg-zinc-100 px-4 py-3">
      <div className="flex items-center justify-between gap-2">
        <div>
          <p className="text-sm font-bold">Device alerts</p>
          <p className="mt-0.5 text-xs text-zinc-600">
            {(mode ? mode === "push" : push)
              ? "Get updates even when Kaamigo is closed."
              : "Keep this tab open to receive alerts in the background."}
          </p>
        </div>
        <button
          type="button"
          disabled={busy}
          onClick={() => void toggle()}
          className="shrink-0 rounded-full bg-zinc-900 px-4 py-2 text-xs font-bold text-white disabled:opacity-60"
        >
          {busy ? "Saving…" : mode ? "Turn off" : "Turn on"}
        </button>
      </div>
      {error && (
        <p role="alert" className="mt-2 text-xs text-rose-700">
          {error}
        </p>
      )}
    </div>
  );
}

export function NotificationHub({
  children,
  bookings,
  partner,
  onBooking,
  onWallet,
}: {
  children: ReactNode;
  bookings: Booking[];
  partner?: string;
  onBooking?: (id: string) => void;
  onWallet?: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const now = useKaamigoClock();
  const { isHydrated } = useKaamigoStore();
  const key = partner ? "partner_" + partner : "customer";
  const [mode, save] = usePreference("kaamigo_alerts_" + key);
  const [read, setRead] = usePreference("kaamigo_read_" + key);
  const [detail, setDetail] = useState("");
  const items = useMemo(
    () => bookings.flatMap((b) => notices(b, partner, now)).sort((a, b) => b.at - a.at),
    [bookings, partner, now],
  );
  const unread = items.filter((item) => item.at > Number(read)).length;
  const previous = useRef<Set<string> | null>(null);
  useEffect(() => {
    if (!isHydrated) return;
    const prior = previous.current;
    previous.current = new Set(items.map((n) => n.id));
    if (!prior) return;
    for (const item of items) {
      if (prior.has(item.id) || item.until <= now) continue;
      if (document.visibilityState === "visible") {
        if (!(partner && ["CANCELLED", "REQUESTED", "REASSIGNED"].includes(item.kind)))
          toast.info(item.title, { description: item.body, id: item.id });
      } else if (
        mode === "tab" &&
        "Notification" in window &&
        Notification.permission === "granted"
      ) {
        const { title, body, tag, url } = devicePayload(item, partner);
        void navigator.serviceWorker.ready
          .then((reg) => reg.showNotification(title, { body, tag, data: { url } }))
          .catch(() => toast.error("Device alert failed. Check notification permissions."));
      }
    }
  }, [isHydrated, items, mode, now, partner]);

  useEffect(() => {
    if (!isHydrated) return;
    function openLink(hash: string) {
      if (partner && hash === "#alerts") dialog.current?.showModal();
      else if (!partner && hash.startsWith("#booking=")) {
        const id = hash.slice(9);
        if (!bookings.some((b) => b.id === id)) return;
        onBooking?.(id);
      } else return;
      if (location.hash === hash)
        history.replaceState(history.state, "", location.pathname + location.search);
    }
    const onHash = () => openLink(location.hash);
    const onMessage = (event: MessageEvent) => {
      if (event.data?.type === "OPEN_ALERT" && event.data.path === location.pathname)
        openLink(event.data.hash);
    };
    onHash();
    window.addEventListener("hashchange", onHash);
    navigator.serviceWorker?.addEventListener("message", onMessage);
    return () => {
      window.removeEventListener("hashchange", onHash);
      navigator.serviceWorker?.removeEventListener("message", onMessage);
    };
  }, [bookings, isHydrated, onBooking, partner]);

  function select(item: Notice) {
    if (partner && item.kind !== "LOW_WALLET") {
      setDetail(detail === item.id ? "" : item.id);
      return;
    }
    dialog.current?.close();
    if (partner) onWallet?.();
    else onBooking?.(item.bookingId);
  }
  return (
    <BellContext.Provider value={{ unread, open: () => dialog.current?.showModal() }}>
      {children}
      <dialog
        ref={dialog}
        aria-label="Notifications"
        className="m-auto w-[min(94vw,440px)] max-h-[85dvh] rounded-3xl bg-white text-zinc-900 shadow-2xl backdrop:bg-black/45"
      >
        <div className="sticky top-0 z-10 bg-white p-5 pb-3">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold text-zinc-500">
                {partner ? "Partner" : "Customer"} inbox
              </p>
              <h2 className="text-xl font-extrabold tracking-tight">Notifications</h2>
            </div>
            <button
              type="button"
              aria-label="Close notifications"
              onClick={() => dialog.current?.close()}
              className="grid size-9 place-items-center rounded-full bg-zinc-100"
            >
              <X size={17} />
            </button>
          </div>
          <DeviceSettings mode={mode} save={save} partner={partner} />
          <div className="mt-4 flex justify-between text-xs font-semibold">
            <span>{unread} unread</span>
            <button
              type="button"
              disabled={!unread}
              onClick={() => setRead(String(Math.max(...items.map((i) => i.at))))}
              className="text-crimson disabled:text-zinc-400"
            >
              Mark all as read
            </button>
          </div>
        </div>
        {items.length === 0 && (
          <p className="p-8 text-center text-sm text-zinc-500">
            Booking updates and messages will appear here.
          </p>
        )}
        <ul className="divide-y divide-black/5 pb-3">
          {items.map((item) => {
            const job = detail === item.id ? bookings.find((b) => b.id === item.bookingId) : null;
            return (
              <li key={item.id}>
                <button
                  type="button"
                  onClick={() => select(item)}
                  className="flex w-full items-center gap-3 px-5 py-3 text-left hover:bg-zinc-50"
                >
                  <span
                    className={`size-2 shrink-0 rounded-full ${item.at > Number(read) ? "bg-rose-600" : "bg-zinc-200"}`}
                  />
                  <span className="min-w-0 grow">
                    <span className="block text-sm font-bold">{item.title}</span>
                    <span className="block text-sm text-zinc-600">{item.body}</span>
                    <span className="mt-1 block text-[11px] text-zinc-500">
                      {new Date(item.at).toLocaleString("en-IN", {
                        day: "numeric",
                        month: "short",
                        hour: "numeric",
                        minute: "2-digit",
                        timeZone: "Asia/Kolkata",
                      })}{" "}
                      · #{item.bookingId.slice(-6)}
                    </span>
                  </span>
                  <ChevronRight size={16} className="shrink-0 text-zinc-400" />
                </button>
                {job && (
                  <div className="mx-5 mb-3 rounded-xl bg-zinc-100 p-3 text-xs">
                    <strong>
                      {job.trade} · {job.status.replace("_", " ")}
                    </strong>
                    <p>#{job.id}</p>
                    {job.status !== "CANCELLED" && (
                      <p className="mt-1">
                        {job.customer_name} · {job.customer_address}
                      </p>
                    )}
                    {job.scheduled_slot && <p>{job.scheduled_slot}</p>}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      </dialog>
    </BellContext.Provider>
  );
}
