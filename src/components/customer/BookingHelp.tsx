"use client";
import { useState } from "react";
import { LifeBuoy, ChevronDown } from "lucide-react";
import { casesFor, categories } from "@/lib/operations";
import { useKaamigoStore } from "@/lib/store";
import type { Booking, CaseType } from "@/types/kaamigo";

export function BookingHelp({ booking: b }: { booking: Booking }) {
  const { office } = useKaamigoStore();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const cases = casesFor(b);
  const options = categories.filter(
    (k) =>
      !cases.some((c) => c.category === k) &&
      (k !== "Refund" || (b.status === "COMPLETED" && !b.operations?.ledger?.refund)) &&
      (k !== "Bill dispute" || ["BILLED", "COMPLETED"].includes(b.status)),
  );
  if (!b.technician_id) return null;
  return (
    <details
      className="group mt-4 rounded-2xl border border-zinc-200 bg-white p-4 text-sm"
      open={cases.length > 0 || undefined}
    >
      <summary className="flex cursor-pointer items-center gap-2 font-bold">
        <LifeBuoy size={17} className="text-crimson" /> Help with this booking
        <ChevronDown size={16} className="ml-auto group-open:rotate-180" />
      </summary>
      {b.operations?.ledger?.refund && (
        <p className="mt-3 text-emerald-700">
          Support recorded a ₹{b.operations.ledger.refund.amount} platform fee refund.
        </p>
      )}
      {cases.map((c) => (
        <article
          key={c.category}
          className="mt-3 rounded-xl bg-zinc-50 p-3 text-xs leading-5 break-words"
        >
          <h3 className="font-bold">
            {c.category} · {c.status}
          </h3>
          <p>{c.detail}</p>
          {c.replies.map((r) => (
            <p key={r.at} className="mt-1 border-l-2 border-crimson pl-2">
              <strong>Support</strong> · {r.message}
            </p>
          ))}
        </article>
      ))}
      {options.length > 0 && (
        <form
          className="mt-4 grid gap-2 text-xs"
          onSubmit={async (e) => {
            e.preventDefault();
            const form = e.currentTarget;
            const data = new FormData(form);
            setError("");
            setBusy(true);
            try {
              await office({
                action: "file",
                id: b.id,
                partner: b.technician_id!,
                category: data.get("category") as CaseType,
                detail: String(data.get("detail")),
              });
              form.reset();
            } catch (err) {
              setError(err instanceof Error ? err.message : "Could not submit your request.");
            } finally {
              setBusy(false);
            }
          }}
        >
          <label className="font-bold">
            What happened?
            <select
              name="category"
              className="mt-2 w-full rounded-xl border border-zinc-200 p-3 text-sm font-medium"
            >
              {options.map((k) => (
                <option key={k}>{k}</option>
              ))}
            </select>
          </label>
          <textarea
            name="detail"
            required
            maxLength={700}
            minLength={5}
            aria-label="Issue details"
            className="rounded-xl border border-zinc-200 p-3 text-sm"
            placeholder="Describe the issue and what would help."
          />
          <p className="text-zinc-600">
            Demo records are shared. Leave out personal details, PINs and payment information.
          </p>
          {error && (
            <p role="alert" className="text-crimson">
              {error}
            </p>
          )}
          <button
            disabled={busy}
            className="rounded-full bg-ink px-4 py-3 font-bold text-white disabled:opacity-50"
          >
            {busy ? "Submitting…" : "Send to support"}
          </button>
        </form>
      )}
    </details>
  );
}
