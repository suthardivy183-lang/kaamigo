"use client";
import { useState, type ReactNode } from "react";
import { useKaamigoStore, useKaamigoClock } from "@/lib/store";
import { casesFor, type OfficeCommand } from "@/lib/operations";
import { replacement } from "@/lib/dispatch";
import { formatINR } from "@/lib/format";
import type { Booking, LedgerAction, SupportCase } from "@/types/kaamigo";

export const input =
  "w-full min-w-0 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-900 focus:border-rose-600 focus:outline-none";
export const button =
  "rounded-xl bg-zinc-900 px-4 py-2.5 text-xs font-bold text-white transition hover:bg-crimson disabled:opacity-40";
export function date(at: number | string) {
  return new Date(at).toLocaleString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZone: "Asia/Kolkata",
  });
}
function Action({
  children,
  build,
  confirm,
}: {
  children: ReactNode;
  build: (form: FormData) => OfficeCommand;
  confirm?: string;
}) {
  const { office } = useKaamigoStore();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        if (pending || (confirm && !window.confirm(confirm))) return;
        const el = e.currentTarget,
          cmd = build(new FormData(el));
        setPending(true);
        setError("");
        try {
          await office(cmd);
          el.reset();
        } catch (err) {
          setError(err instanceof Error ? err.message : "Update failed. Try again.");
        } finally {
          setPending(false);
        }
      }}
    >
      <fieldset className="flex min-w-0 flex-wrap items-center gap-2" disabled={pending}>
        {children}
      </fieldset>
      {error && (
        <p role="alert" className="mt-2 text-xs text-crimson">
          {error}
        </p>
      )}
    </form>
  );
}

export function CaseCard({ b, item }: { b: Booking; item: SupportCase }) {
  const { technicians, applicants } = useKaamigoStore();
  const pro = [...technicians, ...applicants].find((t) => t.id === item.partner);
  return (
    <article className="space-y-3 rounded-2xl border border-zinc-200 bg-white p-4 text-sm sm:p-5">
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="font-bold">{item.category}</h3>
        <span
          className={`rounded-full px-2.5 py-1 text-xs font-bold ${item.status === "Resolved" ? "bg-emerald-50 text-emerald-800" : "bg-amber-50 text-amber-800"}`}
        >
          {item.status}
        </span>
        <span className="ml-auto text-xs text-slate-500">{date(item.opened)}</span>
      </div>
      <p className="text-xs text-slate-600">
        {b.customer_name} · {b.trade} · {pro?.name ?? item.partner} · #{b.id}
      </p>
      <p className="whitespace-pre-wrap break-words rounded-xl bg-zinc-50 p-3">{item.detail}</p>
      {item.replies.map((r) => (
        <div key={r.at} className="border-l-2 border-zinc-200 pl-3 break-words">
          <p className="mb-1 text-xs text-slate-500">Support · {date(r.at)}</p>
          {r.message}
        </div>
      ))}
      {item.category === "Refund" && (
        <p className="text-xs text-slate-600">
          {b.operations?.ledger?.refund
            ? "Platform fee refund recorded."
            : "Use Finance to record any external refund. Closing a case does not move money."}
        </p>
      )}
      {item.status !== "Resolved" && (
        <Action
          key={item.replies.length}
          build={(data) => ({
            action: "review",
            id: b.id,
            partner: b.technician_id!,
            category: item.category,
            status: data.get("status") as "Resolved" | "In review",
            message: String(data.get("message")),
            version: item.replies.length,
          })}
        >
          <textarea
            className={input}
            name="message"
            placeholder="Write a response visible to the customer"
            aria-label="Response to customer"
            required
            minLength={5}
            maxLength={700}
          />
          <select aria-label="Case status" className={input + " max-w-40"} name="status">
            <option>In review</option>
            <option>Resolved</option>
          </select>
          <button className={button}>Send response</button>
        </Action>
      )}
    </article>
  );
}

function Reassign({ b }: { b: Booking }) {
  const { technicians, bookings } = useKaamigoStore();
  const now = useKaamigoClock();
  const eligible = technicians.filter((t) => replacement(b, t, bookings, now));
  if (!eligible.length)
    return (
      <p className="text-xs text-slate-500">
        No other available {b.trade.toLowerCase()} partner meets this booking’s area and fee limit.
      </p>
    );
  return (
    <Action
      confirm="Release this assignment and offer the visit to the selected technician for 60 seconds?"
      build={(data) => ({
        action: "assign",
        id: b.id,
        partner: b.technician_id!,
        to: String(data.get("to")),
      })}
    >
      <select
        className={input + " max-w-sm"}
        name="to"
        defaultValue=""
        aria-label="Replacement technician"
        required
      >
        <option value="" disabled>
          Choose another technician
        </option>
        {eligible.map((t) => (
          <option key={t.id} value={t.id}>
            {t.name} · {formatINR(t.visiting_fee)} visit
          </option>
        ))}
      </select>
      <button className={button}>Reassign job</button>
    </Action>
  );
}

function LedgerForm({ b, entry }: { b: Booking; entry: LedgerAction }) {
  const item = b.operations?.ledger?.[entry];
  const labels = {
    collection: "Customer fee collected",
    refund: "Customer fee refunded",
    reversal: "Partner wallet credited",
  };
  const amount = entry === "reversal" ? b.platform_fee_tech : b.platform_fee_customer;
  if (item)
    return (
      <p className="break-words text-xs font-semibold text-emerald-800">
        {labels[entry]} · {formatINR(item.amount)} · {item.reference} · {date(item.at)}
      </p>
    );
  if (entry === "collection" && b.operations?.ledger?.refund) return null;
  if (entry === "refund" && !b.operations?.ledger?.collection)
    return (
      <p className="text-xs text-zinc-600">
        Record the original collection before logging a fee refund.
      </p>
    );
  const label =
    {
      collection: "Record collection",
      refund: "Record external refund",
      reversal: "Return wallet fee",
    }[entry] +
    " · " +
    formatINR(amount);
  return (
    <Action
      confirm={
        entry === "reversal"
          ? "Credit this job fee back to the partner wallet once?"
          : "Confirm the external transaction has already taken place. This only records it."
      }
      build={(data) => ({
        action: "ledger",
        entry,
        id: b.id,
        partner: b.technician_id!,
        reference: String(data.get("reference")),
      })}
    >
      <input
        name="reference"
        className={input + " max-w-sm"}
        aria-label={labels[entry]}
        placeholder={
          entry === "reversal" ? "Reason for fee reversal" : "Receipt reference, no bank details"
        }
        required
        minLength={4}
        maxLength={100}
      />
      <button className={button}>{label}</button>
    </Action>
  );
}

export function BookingRow({ b, finance = false }: { b: Booking; finance?: boolean }) {
  const { technicians, applicants } = useKaamigoStore();
  const pro = [...technicians, ...applicants].find((t) => t.id === b.technician_id);
  const cases = casesFor(b);
  return (
    <details className="rounded-2xl border border-zinc-200 bg-white p-4 text-sm">
      <summary className="cursor-pointer space-y-1">
        <strong>
          {b.customer_name} · {b.trade}
        </strong>{" "}
        <span className="inline-block rounded-lg bg-zinc-100 px-2 py-1 text-xs font-bold">
          {b.status.replace("_", " ")}
        </span>
        <p className="text-xs text-zinc-600">
          {pro?.name ?? b.technician_id} · {date(b.created_at)} · #{b.id}{" "}
          {cases.length > 0 && " · " + cases.length + " case(s)"}
        </p>
      </summary>
      <div className="mt-3 space-y-3 border-t border-zinc-100 pt-3">
        <p className="break-words">
          {b.customer_address} · {b.scheduled_slot ?? "Urgent"}
        </p>
        {b.issue_note && <p className="break-words text-zinc-600">{b.issue_note}</p>}
        <p className="text-xs font-semibold">
          Customer fee {formatINR(b.platform_fee_customer)} · Partner fee{" "}
          {formatINR(b.platform_fee_tech)} · Labour and parts{" "}
          {formatINR(b.labor_amount + b.parts_amount)}
        </p>
        {b.customer_rating && (
          <p className="break-words">
            ★ {b.customer_rating}/5 · {b.customer_review || "No written review"}
          </p>
        )}
        {finance ? (
          <>
            {b.status === "COMPLETED" && (
              <>
                <LedgerForm b={b} entry="collection" />
                <LedgerForm b={b} entry="refund" />
              </>
            )}
            {b.wallet_deducted && <LedgerForm b={b} entry="reversal" />}
          </>
        ) : (
          <>
            {["REQUESTED", "ACCEPTED"].includes(b.status) && <Reassign b={b} />}
            {cases.map((item) => (
              <CaseCard key={item.category} b={b} item={item} />
            ))}
          </>
        )}
      </div>
    </details>
  );
}
