"use client";

import { useState, type FormEvent } from "react";
import Image from "next/image";
import { ArrowRight, Camera, Check, Droplets, Snowflake, Zap } from "lucide-react";
import { useKaamigoStore } from "@/lib/store";
import { trades, zones, type Applicant, type ApplicationInput } from "@/lib/onboarding";
import type { Trade } from "@/types/kaamigo";

const icons = { Electrical: Zap, Plumbing: Droplets, "AC & Appliance": Snowflake };
const field =
  "mt-2 block h-12 w-full min-w-0 rounded-xl border border-slate-border bg-white px-3 text-base font-medium text-ink outline-none focus:border-crimson focus:ring-2 focus:ring-crimson-soft";
const label = "block min-w-0 text-sm font-bold text-slate-body";

async function thumbnail(file: File) {
  if (
    !["image/jpeg", "image/png", "image/webp"].includes(file.type) ||
    file.size > 5 * 1024 * 1024
  ) {
    throw new Error("Choose a JPG, PNG or WebP photo up to 5 MB.");
  }
  const bitmap = await createImageBitmap(file);
  try {
    const size = Math.min(bitmap.width, bitmap.height);
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 192;
    const context = canvas.getContext("2d");
    if (!context) throw new Error();
    context.drawImage(
      bitmap,
      (bitmap.width - size) / 2,
      (bitmap.height - size) / 2,
      size,
      size,
      0,
      0,
      192,
      192,
    );
    return canvas.toDataURL("image/jpeg", 0.8);
  } finally {
    bitmap.close();
  }
}

export function ApplicationForm({
  previous,
  onSaved,
  onCancel,
}: {
  previous?: Applicant;
  onSaved: (id: string) => void;
  onCancel?: () => void;
}) {
  const { saveApplication } = useKaamigoStore();
  const [trade, setTrade] = useState<Trade | undefined>(previous?.trade);
  const [photo, setPhoto] = useState(previous?.application.photo ?? null);
  const [reading, setReading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving || reading || !trade) return;
    const data = new FormData(event.currentTarget);
    const input: ApplicationInput = {
      name: String(data.get("name")),
      phone: String(data.get("phone")),
      area: String(data.get("area")),
      experience: Number(data.get("experience")),
      fee: Number(data.get("fee")),
      trade,
      photo,
      payout: data.get("payout") === "UPI" ? "UPI" : "Bank transfer",
    };
    setSaving(true);
    setError("");
    try {
      const pro = await saveApplication({ input, id: previous?.id });
      onSaved(pro.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save. Try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-5">
      <div>
        <h1 className="font-heading text-3xl font-extrabold tracking-tight">
          {previous ? "Update application" : "Become a partner"}
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-slate-muted">
          Shared demo · Use sample details and a test photo only.
        </p>
      </div>
      <fieldset disabled={saving} className="min-w-0 space-y-5">
        <div className="flex items-center gap-4">
          <div className="grid size-16 shrink-0 place-items-center rounded-full bg-crimson-soft text-crimson">
            {photo ? (
              <Image
                alt="Profile preview"
                src={photo}
                className="rounded-full"
                width={64}
                height={64}
                unoptimized
              />
            ) : (
              <Camera />
            )}
          </div>
          <div className="text-sm font-bold">
            <label className="cursor-pointer text-crimson underline-offset-4 hover:underline focus-within:underline">
              {reading ? "Preparing photo…" : photo ? "Change photo" : "Add profile photo"}
              <input
                type="file"
                className="sr-only"
                disabled={reading}
                accept="image/jpeg,image/png,image/webp"
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  e.target.value = "";
                  if (!file) return;
                  setReading(true);
                  setError("");
                  try {
                    setPhoto(await thumbnail(file));
                  } catch {
                    setError("Could not read this photo. Choose a JPG, PNG or WebP up to 5 MB.");
                  } finally {
                    setReading(false);
                  }
                }}
              />
            </label>
            {photo && (
              <button
                type="button"
                disabled={reading}
                className="ml-4 text-slate-muted"
                onClick={() => setPhoto(null)}
              >
                Remove
              </button>
            )}
            <p className="mt-1 text-xs font-medium text-slate-muted">
              Optional · JPG, PNG or WebP up to 5 MB
            </p>
          </div>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className={label}>
            Full name
            <input
              className={field}
              name="name"
              defaultValue={previous?.name}
              placeholder="Aman Shah"
              required
              minLength={2}
              maxLength={60}
            />
          </label>
          <label className={label}>
            Mobile number
            <input
              className={field}
              type="tel"
              inputMode="tel"
              name="phone"
              defaultValue={previous?.phone}
              placeholder="+91 98765 43210"
              required
              maxLength={18}
            />
          </label>
        </div>
        <fieldset>
          <legend className={label}>Primary trade</legend>
          <div className="mt-2 grid grid-cols-3 gap-2">
            {trades.map((t) => {
              const Icon = icons[t];
              return (
                <label
                  key={t}
                  className="relative flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border border-slate-border p-2.5 text-center text-xs font-bold has-checked:border-crimson has-checked:bg-crimson-soft has-checked:text-crimson has-focus-visible:ring-2 has-focus-visible:ring-crimson"
                >
                  <input
                    className="sr-only"
                    type="radio"
                    name="trade"
                    checked={trade === t}
                    onChange={() => setTrade(t)}
                    required
                  />
                  <Icon size={21} />
                  {t}
                  {trade === t && <Check className="absolute top-1 right-1 size-4" />}
                </label>
              );
            })}
          </div>
        </fieldset>
        <div className="grid grid-cols-2 gap-4">
          <label className={label}>
            Experience (years)
            <input
              className={field}
              type="number"
              name="experience"
              defaultValue={previous?.application.experience}
              inputMode="numeric"
              min={0}
              max={70}
              placeholder="3"
              required
            />
          </label>
          <label className={label}>
            Visiting fee (₹)
            <input
              className={field}
              type="number"
              name="fee"
              defaultValue={previous?.visiting_fee}
              inputMode="numeric"
              min={0}
              max={9999}
              placeholder="99"
              required
            />
          </label>
          <label className={label + " col-span-2 sm:col-span-1"}>
            Service area
            <select className={field} name="area" defaultValue={previous?.area_name ?? ""} required>
              <option value="" disabled>
                Select area
              </option>
              {zones.map((z) => (
                <option key={z.name}>{z.name}</option>
              ))}
            </select>
          </label>
          <label className={label + " col-span-2 sm:col-span-1"}>
            Payout preference
            <select
              className={field}
              name="payout"
              defaultValue={previous?.application.payout ?? "UPI"}
            >
              <option>UPI</option>
              <option>Bank transfer</option>
            </select>
          </label>
        </div>
        <p className="text-xs leading-relaxed text-slate-muted">
          Identity is checked in person. Keep ID documents and payment details private.
        </p>
        {error && (
          <p role="alert" className="text-sm font-semibold text-crimson">
            {error}
          </p>
        )}
        <button
          disabled={saving || reading}
          className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-crimson px-4 text-sm font-bold text-white hover:bg-crimson-hover disabled:opacity-60"
        >
          {saving ? "Saving…" : previous ? "Resubmit application" : "Submit application"}
          <ArrowRight size={18} />
        </button>
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            className="w-full text-sm font-bold text-slate-muted"
          >
            Cancel
          </button>
        )}
      </fieldset>
    </form>
  );
}
