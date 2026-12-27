"use client";

import { useState } from "react";
import Link from "next/link";
import { ChevronDown, UserRoundPlus } from "lucide-react";
import { useKaamigoStore } from "@/lib/store";
import type { ApplicationStatus } from "@/types/kaamigo";
import type { Applicant } from "@/lib/onboarding";
import { PartnerAvatar } from "@/components/partner/PartnerAvatar";

const tones = {
  PENDING: "bg-amber-soft text-amber-800",
  VERIFIED: "bg-blue-50 text-blue-800",
  ACTIVE: "bg-trust-soft text-emerald-800",
  REJECTED: "bg-crimson-soft text-crimson",
  SUSPENDED: "bg-crimson-soft text-crimson",
};

function ReviewRow({ pro }: { pro: Applicant }) {
  const { saveApplication } = useKaamigoStore();
  const [decision, setDecision] = useState<"REJECTED" | "SUSPENDED" | null>(null);
  const [reason, setReason] = useState("");
  const [checked, setChecked] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const { status, experience, payout, submitted_at } = pro.application;
  async function review(next: ApplicationStatus) {
    setBusy(true);
    setError("");
    try {
      await saveApplication({ id: pro.id, status: next, reason: decision ? reason : undefined });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update this application.");
    } finally {
      setBusy(false);
    }
  }
  const primary =
    "rounded-lg bg-ink px-4 py-2.5 text-xs font-bold text-white hover:bg-crimson disabled:opacity-50";
  const secondary =
    "rounded-lg bg-crimson-soft px-4 py-2.5 text-xs font-bold text-crimson disabled:opacity-50";
  return (
    <article className="grid items-center gap-4 py-4 text-sm lg:grid-cols-[1fr_1fr_1.2fr]">
      <div className="flex min-w-0 items-center gap-3">
        <span className="grid size-12 shrink-0 place-items-center rounded-full bg-surface-light font-bold">
          <PartnerAvatar pro={pro} />
        </span>
        <div className="min-w-0">
          <h3 className="font-bold break-words">{pro.name}</h3>
          <p className="mt-1 text-xs text-slate-muted">
            {pro.phone} · {new Date(submitted_at).toLocaleDateString("en-IN")}
          </p>
          <span
            className={`mt-1.5 inline-block rounded-md px-2 py-1 text-[10px] font-bold ${tones[status]}`}
          >
            {status}
          </span>
        </div>
      </div>
      <div>
        <p className="font-bold">
          {pro.trade} · {experience} yr
        </p>
        <p className="mt-1 text-xs leading-relaxed text-slate-muted">
          {pro.area_name} · ₹{pro.visiting_fee} visit · {payout}
        </p>
        {pro.application.reason && (
          <p className="mt-2 text-xs break-words text-crimson">{pro.application.reason}</p>
        )}
      </div>
      <fieldset disabled={busy} className="min-w-0 space-y-2">
        {decision ? (
          <>
            <label className="block text-xs font-bold">
              Reason shown to partner
              <textarea
                className="mt-2 w-full rounded-lg border border-slate-border p-2 text-sm font-medium"
                maxLength={200}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
              />
            </label>
            <button
              disabled={!reason.trim()}
              onClick={() => review(decision)}
              className={secondary}
            >
              {decision === "REJECTED" ? "Confirm rejection" : "Confirm suspension"}
            </button>
            <button
              className="ml-3 text-xs font-bold"
              onClick={() => {
                setDecision(null);
                setError("");
              }}
            >
              Cancel
            </button>
          </>
        ) : (
          <>
            {status === "PENDING" && (
              <label className="flex items-center gap-2 text-xs font-bold">
                <input
                  type="checkbox"
                  className="size-4 accent-crimson"
                  checked={checked}
                  onChange={(e) => setChecked(e.target.checked)}
                />{" "}
                I checked this partner’s ID in person
              </label>
            )}
            <div className="flex flex-wrap gap-2">
              {status === "PENDING" && (
                <button className={primary} disabled={!checked} onClick={() => review("VERIFIED")}>
                  Verify identity
                </button>
              )}
              {status === "VERIFIED" && (
                <button className={primary} onClick={() => review("ACTIVE")}>
                  Approve & activate
                </button>
              )}
              {(status === "PENDING" || status === "VERIFIED") && (
                <button className={secondary} onClick={() => setDecision("REJECTED")}>
                  Reject
                </button>
              )}
              {status === "ACTIVE" && (
                <button className={secondary} onClick={() => setDecision("SUSPENDED")}>
                  Suspend
                </button>
              )}
              {status === "SUSPENDED" && (
                <button className={primary} onClick={() => review("ACTIVE")}>
                  Reactivate
                </button>
              )}
              {status === "REJECTED" && (
                <span className="text-xs text-slate-muted">Awaiting resubmission</span>
              )}
            </div>
          </>
        )}
        {error && (
          <p role="alert" className="text-xs text-crimson">
            {error}
          </p>
        )}
      </fieldset>
    </article>
  );
}

export function PartnerApplications() {
  const { applicants } = useKaamigoStore();
  const sorted = [...applicants].sort((a, b) =>
    b.application.submitted_at.localeCompare(a.application.submitted_at),
  );
  const queue = sorted.filter((p) => ["PENDING", "VERIFIED"].includes(p.application.status));
  const others = sorted.filter((p) => !queue.includes(p));
  const row = (pro: Applicant) => (
    <ReviewRow key={pro.id + pro.application.status + pro.application.submitted_at} pro={pro} />
  );
  return (
    <section
      id="applications"
      className="scroll-mt-20 rounded-2xl border border-slate-200 bg-white px-5 py-4 shadow-xs"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-heading font-extrabold">
          Partner applications{" "}
          <span className="ml-1 rounded-lg bg-crimson-soft px-2 py-1 text-xs text-crimson">
            {queue.length} to review
          </span>
        </h2>
        <Link
          href="/partner/join"
          className="flex items-center gap-2 text-xs font-bold text-crimson"
        >
          <UserRoundPlus size={16} /> Partner registration
        </Link>
      </div>
      <div className="divide-y divide-slate-border">{queue.map(row)}</div>
      {others.length > 0 && (
        <details className="mt-3 border-t border-slate-border pt-3">
          <summary className="flex cursor-pointer items-center gap-2 text-xs font-bold text-slate-muted">
            <ChevronDown size={16} /> Reviewed applications ({others.length})
          </summary>
          <div className="divide-y divide-slate-border">{others.map(row)}</div>
        </details>
      )}
    </section>
  );
}
