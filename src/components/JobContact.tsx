"use client";

import { useState } from "react";
import { MessageCircle } from "lucide-react";
import { useKaamigoStore } from "@/lib/store";
import { messages, fromPartner, fromCustomer } from "@/lib/notifications";
import type { Booking, QuickMessage } from "@/types/kaamigo";

export function JobContact({ booking, partner = false }: { booking: Booking; partner?: boolean }) {
  const { sendSignal } = useKaamigoStore();
  const [sending, setSending] = useState<QuickMessage | null>(null);
  const [error, setError] = useState("");
  const options = partner ? fromPartner : fromCustomer;
  const incoming = partner ? fromCustomer : fromPartner;
  const updates =
    booking.activity?.filter(
      (e) => e.partner === booking.technician_id && incoming.includes(e.kind as QuickMessage),
    ) ?? [];
  async function send(kind: QuickMessage) {
    if (!booking.technician_id || sending) return;
    setSending(kind);
    setError("");
    try {
      await sendSignal(booking.id, booking.technician_id, kind);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not send. Try again.");
    } finally {
      setSending(null);
    }
  }
  return (
    <section
      className={`rounded-2xl p-3 text-xs ${partner ? "bg-white/5 text-white" : "bg-zinc-50 text-zinc-900"}`}
    >
      <h3 className="flex items-center gap-1.5 font-bold">
        <MessageCircle size={15} />
        Message your {partner ? "customer" : "technician"}
      </h3>
      <div aria-live="polite">
        {updates.map((e) => (
          <p className="mt-2 font-semibold" key={e.kind}>
            {partner ? "Customer" : "Technician"} · {messages[e.kind as QuickMessage]}
          </p>
        ))}
      </div>
      <div className="mt-2 flex flex-wrap gap-2">
        {options.map((kind) => {
          const sent = booking.activity?.some(
            (e) => e.kind === kind && e.partner === booking.technician_id,
          );
          return (
            <button
              key={kind}
              type="button"
              disabled={Boolean(sending) || sent}
              onClick={() => void send(kind)}
              className={`rounded-full border px-3 py-2 font-semibold disabled:opacity-60 ${partner ? "border-white/20 text-emerald-300" : "border-rose-200 bg-white text-crimson"}`}
            >
              {sending === kind ? "Sending…" : messages[kind]}
              {sent ? " ✓" : ""}
            </button>
          );
        })}
      </div>
      {error && (
        <p className="mt-2" role="alert">
          {error}
        </p>
      )}
    </section>
  );
}
