"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowLeft, ArrowRight, MapPin, Wrench } from "lucide-react";
import { useKaamigoStore } from "@/lib/store";
import { usePartnerProfile } from "@/hooks/usePartnerProfile";
import { ApplicationForm } from "@/components/partner/ApplicationForm";
import { PartnerAvatar } from "@/components/partner/PartnerAvatar";

const messages = {
  PENDING: [
    "Application pending",
    "An admin will review your details and confirm your identity in person. Return here for updates.",
  ],
  VERIFIED: [
    "Identity verified",
    "Your details have been checked. An admin still needs to activate your profile before you can take jobs.",
  ],
  ACTIVE: [
    "Ready for work",
    "Open your dashboard and go online when you’re available. Check your wallet balance before taking jobs.",
  ],
  REJECTED: [
    "Changes requested",
    "Update the details below and resubmit your application for review.",
  ],
  SUSPENDED: [
    "Profile suspended",
    "You can’t take new jobs. Contact your local coordinator to resolve the issue.",
  ],
};

export function PartnerOnboarding() {
  const { isHydrated, demoSettings } = useKaamigoStore();
  const { profiles, selected, select } = usePartnerProfile();
  const [mode, setMode] = useState<"new" | "edit" | null>(null);
  const [warning, setWarning] = useState("");
  const app = selected?.application;
  const showForm = !selected || mode === "new" || (mode === "edit" && app?.status === "REJECTED");
  const [heading, detail] = app ? messages[app.status] : [];
  function choose(id: string) {
    try {
      select(id);
      setMode(null);
      setWarning("");
      window.scrollTo(0, 0);
    } catch {
      setWarning("Browser storage is unavailable. Check with the admin before applying again.");
    }
  }
  return (
    <main className="min-h-dvh bg-surface-warm px-4 pb-12 text-ink sm:px-8">
      <header className="mx-auto flex max-w-5xl items-center justify-between py-6">
        <Link href="/" className="font-heading text-xl font-extrabold tracking-tight text-crimson">
          Kaamigo
        </Link>
        {app && app.status !== "ACTIVE" ? (
          <Link href="/" className="flex items-center gap-2 text-sm font-bold">
            <ArrowLeft size={16} /> Home
          </Link>
        ) : (
          <Link href="/partner" className="flex items-center gap-2 text-sm font-bold">
            <ArrowLeft size={16} /> Partner app
          </Link>
        )}
      </header>
      <div className="mx-auto grid max-w-5xl overflow-hidden rounded-3xl border border-slate-border bg-white shadow-sm lg:grid-cols-[0.85fr_1.3fr]">
        <aside className="relative isolate flex flex-col justify-between overflow-hidden bg-[#4E101B] p-6 text-white sm:p-9 lg:p-10">
          <Wrench
            aria-hidden
            className="absolute -right-14 -bottom-8 -z-10 size-56 -rotate-12 text-white/5 lg:size-96"
            strokeWidth={1.2}
          />
          <div>
            <span className="flex items-center gap-2 text-xs font-bold tracking-widest uppercase">
              <MapPin size={15} /> Adajan, Surat
            </span>
            <p className="mt-5 max-w-xs font-heading text-3xl leading-tight font-extrabold tracking-tight lg:mt-12 lg:text-5xl">
              Your trade.
              <br />
              Your schedule.
            </p>
          </div>
          <p className="mt-5 max-w-xs text-sm leading-relaxed text-white/85 lg:text-base">
            Keep your full labour and parts charges. Kaamigo deducts ₹{demoSettings.service_rules?.partnerFee ?? 30} when you start a job with
            the customer’s PIN.
          </p>
        </aside>
        <section className="min-w-0 p-5 sm:p-9 lg:p-10">
          {warning && (
            <p role="alert" className="mb-4 text-sm text-crimson">
              {warning}
            </p>
          )}
          {!isHydrated ? (
            <p role="status">Loading partner details…</p>
          ) : (
            <>
              {profiles.length > 0 && !mode && (
                <label className="mb-6 block text-xs font-bold text-slate-muted">
                  Profiles on this browser
                  <select
                    className="mt-2 h-11 w-full rounded-xl border border-slate-border px-3 text-sm text-ink"
                    value={selected?.id ?? ""}
                    onChange={(event) => choose(event.target.value)}
                  >
                    <option value="">Ramesh Patel · Demo</option>
                    {profiles.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} · {p.phone.slice(-4)}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              {showForm ? (
                <ApplicationForm
                  key={mode ?? "initial"}
                  previous={mode === "edit" ? selected : undefined}
                  onSaved={choose}
                  onCancel={mode ? () => setMode(null) : undefined}
                />
              ) : (
                selected &&
                app && (
                  <div className="space-y-5" aria-live="polite">
                    <div className="flex items-center gap-3">
                      <span className="grid size-14 shrink-0 place-items-center rounded-full bg-crimson-soft font-bold text-crimson">
                        <PartnerAvatar pro={selected} />
                      </span>
                      <div className="min-w-0">
                        <p className="truncate font-bold">{selected.name}</p>
                        <p className="text-sm text-slate-muted">{selected.phone}</p>
                      </div>
                    </div>
                    <h1 className="font-heading text-3xl font-extrabold tracking-tight">
                      {heading}
                    </h1>
                    <p className="text-sm leading-relaxed text-slate-muted">{detail}</p>
                    {app.reason && (
                      <p className="rounded-xl bg-crimson-soft p-4 text-sm break-words text-crimson">
                        {app.reason}
                      </p>
                    )}
                    <dl className="divide-y divide-slate-border text-sm">
                      {Object.entries({
                        Trade: selected.trade,
                        Area: selected.area_name,
                        Experience: app.experience + " years",
                        "Visiting fee": "₹" + selected.visiting_fee,
                        "Payout preference": app.payout,
                      }).map(([title, value]) => (
                        <div key={title} className="flex justify-between gap-2 py-3">
                          <dt className="text-slate-muted">{title}</dt>
                          <dd className="text-right font-bold">{value}</dd>
                        </div>
                      ))}
                    </dl>
                    {app.status === "ACTIVE" && (
                      <Link
                        className="flex items-center justify-center gap-2 rounded-xl bg-crimson p-4 text-sm font-bold text-white"
                        href="/partner"
                      >
                        Open dashboard <ArrowRight size={16} />
                      </Link>
                    )}
                    {app.status === "REJECTED" && (
                      <button
                        onClick={() => setMode("edit")}
                        className="w-full rounded-xl bg-crimson p-4 text-sm font-bold text-white"
                      >
                        Edit application
                      </button>
                    )}
                    <button
                      onClick={() => setMode("new")}
                      className="w-full text-sm font-bold text-crimson"
                    >
                      Apply for another technician
                    </button>
                  </div>
                )
              )}
            </>
          )}
        </section>
      </div>
    </main>
  );
}
