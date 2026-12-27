"use client";
import {useServiceRules} from "@/lib/store";
import { useCallback, useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { LocateFixed, Search, X, House, BriefcaseBusiness, MapPin } from "lucide-react";
import { inZone, locate, type Place, type Point } from "@/lib/geo";
import { ADAJAN_CENTER } from "@/data/seed";
import { zones } from "@/lib/onboarding";

const LocationMap = dynamic(() => import("./LocationMap"), {
  ssr: false,
  loading: () => <div className="h-48 rounded-xl bg-surface-light" />,
});
const slots = ["Home", "Work"] as const;
type Slot = (typeof slots)[number];
type Saved = Partial<Record<Slot, Place>>;
const key = "kaamigo_places_v1";
function readPlaces(): Saved {
  try {
    return JSON.parse(localStorage.getItem(key) || "{}") || {};
  } catch {
    return {};
  }
}
function localMatches(query: string) {
  const q = query.trim().toLowerCase();
  return [{ name: "Adajan", ...ADAJAN_CENTER }, ...zones]
    .filter((z) => z.name.toLowerCase().includes(q))
    .map((z) => ({ lat: z.lat, lng: z.lng, address: z.name + ", Surat" }));
}

export function LocationPicker({
  initial,
  partner = false,
  onClose,
  onConfirm,
}: {
  initial: Place;
  partner?: boolean;
  onClose: () => void;
  onConfirm: (place: Place) => void | Promise<void>;
}) {
  const rules=useServiceRules();
  const modal = useRef<HTMLDialogElement>(null);
  const [point, setPoint] = useState<Point>(initial);
  const [address, setAddress] = useState(initial.address);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<Place[]>([]);
  const [saved, setSaved] = useState(readPlaces);
  const [slot, setSlot] = useState<Slot | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState("");
  const [hint, setHint] = useState("Tap the map to adjust the pin.");
  const within = inZone(point,rules.areaKm);
  useEffect(() => {
    const dialog = modal.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  const pick = useCallback((p: Point) => {
    setPoint(p);
    setResults([]);
    setQuery("");
    setError("");
    setHint("Pin moved. Check the address before confirming.");
    setAddress("");
  }, []);
  function choose(place: Place) {
    pick(place);
    setAddress(place.address);
    setHint("Check the pin and add your flat or building.");
  }
  async function gps() {
    setError("");
    setBusy("gps");
    try {
      const gps = await locate();
      pick({ lat: gps.latitude, lng: gps.longitude });
      setHint("GPS accuracy ±" + Math.ceil(gps.accuracy) + " m. Adjust the pin if needed.");
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy("");
    }
  }
  async function search() {
    if (!query.trim() || busy) return;
    setBusy("search");
    setError("");
    const matches = localMatches(query);
    try {
      const params = new URLSearchParams({
        q: query.trim() + ", Surat",
        lat: String(ADAJAN_CENTER.lat),
        lon: String(ADAJAN_CENTER.lng),
        limit: "5",
        lang: "en",
      });
      const response = await fetch("https://photon.komoot.io/api/?" + params, {
        signal: AbortSignal.timeout(5500),
      });
      if (!response.ok) throw new Error();
      const { features } = await response.json();
      for (const feature of features) {
        const [lng, lat] = feature.geometry.coordinates;
        const p = feature.properties;
        const label = [p.name, p.street, p.district, p.city].filter(Boolean).join(", ");
        if (label && Number.isFinite(lat) && Number.isFinite(lng))
          matches.push({ lat, lng, address: label });
      }
      if (!matches.length) setError("No results. Try a nearby landmark or place a pin.");
    } catch {
      if (!matches.length) setError("Search is unavailable. Use GPS or tap the map.");
    } finally {
      setResults(matches);
      setBusy("");
    }
  }
  async function confirm() {
    if (!within || busy || (!partner && !address.trim())) return;
    setBusy("saving");
    setError("");
    const place = { lat: point.lat, lng: point.lng, address: address.trim() };
    try {
      if (slot && !partner) localStorage.setItem(key, JSON.stringify({ ...saved, [slot]: place }));
      await onConfirm(place);
      onClose();
    } catch (err) {
      setError((err as Error).message);
      setBusy("");
    }
  }
  function forget(name: Slot) {
    const next = { ...saved };
    delete next[name];
    try {
      localStorage.setItem(key, JSON.stringify(next));
      setSaved(next);
    } catch {
      setError("Browser storage is unavailable.");
    }
  }
  return (
    <dialog
      ref={modal}
      aria-labelledby="place-title"
      onCancel={(e) => {
        e.preventDefault();
        if (busy !== "saving") onClose();
      }}
      className="fixed inset-0 m-auto max-h-[94dvh] w-[min(94vw,480px)] max-w-none overflow-y-auto rounded-3xl bg-white text-ink shadow-2xl backdrop:bg-black/50"
    >
      <div className="space-y-3.5 p-5">
        <div className="flex items-center justify-between">
          <h2 id="place-title" className="font-heading text-xl font-bold">
            {partner ? "Set your work location" : "Service location"}
          </h2>
          <button
            disabled={busy === "saving"}
            onClick={onClose}
            aria-label="Close location picker"
            className="rounded-full bg-surface-light p-2"
          >
            <X size={17} />
          </button>
        </div>
        <form
          className="flex items-center gap-2 rounded-xl border border-slate-border px-3 py-1.5"
          onSubmit={(e) => {
            e.preventDefault();
            void search();
          }}
        >
          <Search className="shrink-0 text-slate-muted" size={16} />
          <input
            aria-label="Search Surat"
            maxLength={120}
            className="h-9 min-w-0 flex-1 text-sm outline-none"
            placeholder="Search area or landmark in Surat"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setResults([]);
            }}
          />
          <button
            disabled={!!busy || !query.trim()}
            className="text-xs font-bold text-crimson disabled:opacity-50"
          >
            {busy === "search" ? "Finding…" : "Search"}
          </button>
        </form>
        {results.length > 0 && (
          <div className="max-h-36 divide-y divide-slate-border overflow-y-auto">
            {results.map((p, i) => (
              <button
                key={i}
                onClick={() => choose(p)}
                className="block w-full py-2 text-left text-sm font-semibold hover:text-crimson"
              >
                {p.address}
              </button>
            ))}
          </div>
        )}
        <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
          <button
            disabled={!!busy}
            onClick={gps}
            className="flex items-center gap-2 rounded-full bg-crimson-soft px-3 py-2.5 text-crimson"
          >
            <LocateFixed size={16} />
            {busy === "gps" ? "Locating…" : "Use my location"}
          </button>
          {!partner &&
            slots.map(
              (name) =>
                saved[name] && (
                  <div
                    key={name}
                    className="flex items-center rounded-full border border-slate-border"
                  >
                    <button
                      className="flex items-center gap-1 py-2 pl-2"
                      onClick={() => choose(saved[name]!)}
                    >
                      {name === "Home" ? <House size={14} /> : <BriefcaseBusiness size={14} />}
                      {name}
                    </button>
                    <button
                      className="p-2"
                      aria-label={"Remove " + name}
                      onClick={() => forget(name)}
                    >
                      <X size={13} />
                    </button>
                  </div>
                ),
            )}
        </div>
        <LocationMap point={point} onPick={pick} />
        <div aria-live="polite" className="space-y-1 text-xs leading-relaxed text-slate-muted">
          <p className="flex items-center gap-1 font-bold text-ink">
            <MapPin size={14} />
            {point.lat.toFixed(5)}, {point.lng.toFixed(5)}
          </p>
          <p>{hint}</p>
          {!within && (
            <p className="font-bold text-crimson">
              Outside the {rules.areaKm} km Adajan service area.{" "}
              <button
                className="underline"
                onClick={() =>
                  choose({
                    lat: ADAJAN_CENTER.lat,
                    lng: ADAJAN_CENTER.lng,
                    address: "Adajan, Surat",
                  })
                }
              >
                Return to Adajan
              </button>
            </p>
          )}
        </div>
        {!partner && (
          <>
            <label className="block text-xs font-bold">
              Flat, building and street
              <input
                className="mt-1.5 h-11 w-full rounded-xl border border-slate-border px-3 text-sm font-medium"
                placeholder="Add details for the technician"
                value={address}
                maxLength={200}
                onChange={(e) => setAddress(e.target.value)}
              />
            </label>
            <div className="flex items-center gap-2 text-xs text-slate-muted">
              Save on this device
              {slots.map((name) => (
                <button
                  key={name}
                  onClick={() => setSlot(slot === name ? null : name)}
                  aria-pressed={slot === name}
                  className="rounded-full bg-surface-light px-3 py-2 font-bold aria-pressed:bg-ink aria-pressed:text-white"
                >
                  {name}
                </button>
              ))}
            </div>
          </>
        )}
        <p className="text-xs leading-relaxed text-slate-muted">
          {partner
            ? "Confirming shares this pin with the demo."
            : "Booking shares the address and pin with the demo."}{" "}
          Search uses Photon. Use test locations.
        </p>
        {error && (
          <p role="alert" className="text-xs font-bold text-crimson">
            {error}
          </p>
        )}
        <button
          className="h-12 w-full rounded-xl bg-crimson text-sm font-bold text-white disabled:opacity-40"
          disabled={!within || !!busy || (!partner && !address.trim())}
          onClick={confirm}
        >
          {busy === "saving" ? "Saving…" : "Confirm location"}
        </button>
      </div>
    </dialog>
  );
}
