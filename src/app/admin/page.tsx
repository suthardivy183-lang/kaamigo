"use client";

import { useState } from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import {
  ArrowUpRight,
  ClipboardList,
  Headset,
  Users,
  Wrench,
  Wallet,
  SlidersHorizontal,
  FlaskConical,
  Search,
  Inbox,
} from "lucide-react";
import { useKaamigoStore, useServiceRules } from "@/lib/store";
import { casesFor, financials } from "@/lib/operations";
import { formatINR } from "@/lib/format";
import { BookingRow, CaseCard, input, button, date } from "@/components/admin/BookingActions";
import { PartnerApplications } from "@/components/admin/PartnerApplications";
import type { Booking } from "@/types/kaamigo";

const ExpoTools = dynamic(() => import("@/components/admin/ExpoTools"));
const tabs = [
  ["Support", Headset],
  ["Bookings", ClipboardList],
  ["Customers", Users],
  ["Technicians", Wrench],
  ["Finance", Wallet],
  ["Settings", SlidersHorizontal],
  ["Demo tools", FlaskConical],
] as const;
type Tab = (typeof tabs)[number][0];
function Settings() {
  const rules = useServiceRules();
  const { saveRules } = useKaamigoStore();
  const [busy, setBusy] = useState(false),
    [result, setResult] = useState("");
  return (
    <form
      key={JSON.stringify(rules)}
      className="max-w-xl space-y-4 rounded-2xl border border-zinc-200 bg-white p-6 text-sm"
      onSubmit={async (e) => {
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        setBusy(true);
        setResult("");
        try {
          await saveRules({
            customerFee: Number(data.get("customerFee")),
            partnerFee: Number(data.get("partnerFee")),
            areaKm: Number(data.get("areaKm")),
          });
          setResult("Saved for new bookings.");
        } catch (err) {
          setResult(err instanceof Error ? err.message : "Settings could not be saved.");
        } finally {
          setBusy(false);
        }
      }}
    >
      <h3 className="text-lg font-bold">New booking defaults</h3>
      <p className="text-zinc-600">
        Existing jobs keep their original fees and service area. The maximum trip between a partner
        and a customer is 3 km.
      </p>
      {(["customerFee", "partnerFee"] as const).map((key) => (
        <label key={key} className="block font-semibold">
          {key === "customerFee" ? "Customer platform fee (₹)" : "Partner start fee (₹)"}
          <input
            type="number"
            className={input + " mt-2"}
            name={key}
            min={1}
            max={500}
            defaultValue={rules[key]}
            required
          />
        </label>
      ))}
      <label className="block font-semibold">
        Service area around Adajan
        <select name="areaKm" defaultValue={rules.areaKm} className={input + " mt-2"}>
          {[1, 2, 3].map((n) => (
            <option key={n} value={n}>
              {n} km radius
            </option>
          ))}
        </select>
      </label>
      <button disabled={busy} className={button}>
        Save settings
      </button>
      <p role="status">{result}</p>
    </form>
  );
}
function Empty({ children }: { children: string }) {
  return (
    <div className="rounded-2xl border border-dashed border-zinc-300 bg-white px-4 py-12 text-center text-sm text-zinc-500">
      <Inbox className="mx-auto mb-3 text-zinc-400" />
      {children}
    </div>
  );
}

export default function AdminPage() {
  const { bookings, technicians, applicants, walletTransactions, syncMode, isHydrated } =
    useKaamigoStore();
  const [tab, setTab] = useState<Tab>("Support");
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("Unresolved");
  const cases = bookings
    .flatMap((b) => casesFor(b).map((item) => ({ b, item })))
    .sort((a, b) => b.item.opened - a.item.opened);
  const open = cases.filter((c) => c.item.status !== "Resolved");
  const active = bookings.filter((b) => !["COMPLETED", "CANCELLED"].includes(b.status));
  const pending = applicants.filter((t) => ["PENDING", "VERIFIED"].includes(t.application.status));
  const money = financials(bookings);
  function go(next: Tab, filter = next === "Support" ? "Unresolved" : "All", query = "") {
    setTab(next);
    setSearch(query);
    setFilter(filter);
  }
  const matches = (...fields: unknown[]) =>
    fields.join(" ").toLowerCase().includes(search.trim().toLowerCase());
  const partners = [...technicians, ...applicants.filter((a) => a.application.status !== "ACTIVE")];
  const name = (id: string | null) => partners.find((p) => p.id === id)?.name ?? id;
  const jobs = bookings.filter((b) =>
    matches(
      b.id,
      b.trade,
      b.customer_name,
      b.customer_address,
      name(b.technician_id),
      b.customer_review,
      b.status,
    ),
  );
  const tickets = cases.filter(
    ({ b, item }) =>
      (filter === "All" ||
        (filter === "Unresolved" && item.status !== "Resolved") ||
        item.status === filter ||
        item.category === filter) &&
      matches(b.id, b.customer_name, b.trade, name(item.partner), item.detail, item.category),
  );
  const filtered = jobs.filter(
    (b) =>
      filter === "All" ||
      (filter === "Active" && active.includes(b)) ||
      b.status === filter ||
      (filter === "Rated" && b.customer_rating !== null),
  );
  const customers = new Map<string, Booking[]>();
  for (const b of bookings) {
    const key = b.customer_feed ?? b.id;
    const list = customers.get(key) ?? [];
    list.push(b);
    customers.set(key, list);
  }
  const groups = [...customers.values()].filter((group) => group.some((b) => jobs.includes(b)));
  const filters =
    tab === "Support"
      ? [
          "Unresolved",
          "Open",
          "In review",
          "Resolved",
          "Rework",
          "Refund",
          "Report technician",
          "All",
        ]
      : tab === "Bookings"
        ? [
            "All",
            "Active",
            "REQUESTED",
            "ACCEPTED",
            "IN_PROGRESS",
            "BILLED",
            "COMPLETED",
            "CANCELLED",
            "Rated",
          ]
        : [];
  const stats = [
    { label: "Unresolved cases", value: open.length, section: "Support" as const },
    { label: "Active bookings", value: active.length, section: "Bookings" as const },
    { label: "Partner applications", value: pending.length, section: "Technicians" as const },
    {
      label: "Net customer fees logged",
      value: formatINR(money.collected - money.refunded),
      section: "Finance" as const,
    },
  ];
  if (!isHydrated) return <main className="min-h-screen bg-zinc-50 p-8">Loading operations…</main>;
  return (
    <main className="min-h-screen flex-1 bg-[#f6f7f9] pb-16 text-zinc-900">
      <div className="bg-[#15171c] text-white">
        <div className="mx-auto max-w-6xl px-4 pb-14 pt-7 sm:px-7">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <span className="grid size-10 place-items-center rounded-2xl bg-crimson font-heading text-xl font-black">
                K
              </span>
              <div>
                <p className="text-xs font-semibold text-zinc-400">Kaamigo · Adajan</p>
                <h1 className="font-heading text-2xl font-bold tracking-tight">Operations</h1>
              </div>
            </div>
            <div className="flex items-center gap-4 text-xs">
              <span className="rounded-full bg-white/10 px-3 py-2 text-zinc-200">
                {syncMode === "supabase" ? "Shared demo" : "Local demo"}
              </span>
              <Link className="flex items-center gap-1 font-bold" href="/customer">
                Customer view <ArrowUpRight size={15} />
              </Link>
            </div>
          </div>
          <p className="mt-4 text-xs text-zinc-400">
            Admin access is open for testing. Use sample data only.
          </p>
        </div>
      </div>
      <div className="mx-auto -mt-9 max-w-6xl space-y-6 px-4 sm:px-7">
        <div className="grid grid-cols-2 gap-2 sm:gap-4 lg:grid-cols-4">
          {stats.map((s) => (
            <button
              key={s.label}
              onClick={() => go(s.section, s.section === "Bookings" ? "Active" : undefined)}
              className="rounded-2xl border border-zinc-200 bg-white p-4 text-left shadow-xs hover:border-rose-300 sm:p-5"
            >
              <span className="flex items-center justify-between gap-1 text-xs font-semibold text-zinc-600">
                {s.label}
                <ArrowUpRight size={14} className="shrink-0" />
              </span>
              <strong className="mt-2 block font-heading text-2xl tabular-nums sm:text-3xl">
                {s.value}
              </strong>
            </button>
          ))}
        </div>
        <nav
          aria-label="Operations"
          className="flex flex-wrap gap-1 rounded-2xl border border-zinc-200 bg-white p-1.5"
        >
          {tabs.map(([name, Icon]) => (
            <button
              key={name}
              aria-pressed={tab === name}
              onClick={() => go(name)}
              className={`flex grow items-center justify-center gap-2 rounded-xl px-3 py-3 text-xs font-bold ${tab === name ? "bg-zinc-900 text-white" : "text-zinc-600 hover:bg-zinc-100"}`}
            >
              <Icon size={16} />
              {name}
            </button>
          ))}
        </nav>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-heading text-xl font-bold">
            {tab === "Support" ? "Support queue" : tab}
          </h2>
          {tab !== "Settings" && tab !== "Demo tools" && (
            <div className="flex w-full min-w-0 flex-wrap gap-2 sm:w-auto sm:flex-nowrap">
              <label className="relative min-w-0 grow sm:w-64">
                <Search size={16} className="absolute top-3 left-3 text-zinc-500" />
                <input
                  type="search"
                  aria-label={"Search " + tab}
                  className={input + " pl-9"}
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder={"Search " + tab.toLowerCase()}
                />
              </label>
              {filters.length > 0 && (
                <select
                  aria-label="Filter results"
                  className={input + " max-w-44 sm:w-44"}
                  value={filter}
                  onChange={(e) => setFilter(e.target.value)}
                >
                  {filters.map((f) => (
                    <option key={f} value={f}>
                      {f.replace("_", " ")}
                    </option>
                  ))}
                </select>
              )}
            </div>
          )}
        </div>
        <section key={tab} className="space-y-3">
          {tab === "Support" &&
            (tickets.length ? (
              tickets.map(({ b, item }) => (
                <CaseCard key={b.id + item.category} b={b} item={item} />
              ))
            ) : (
              <Empty>No cases match this view. Complaints and warranty requests appear here.</Empty>
            ))}
          {tab === "Bookings" &&
            (filtered.length ? (
              filtered.map((b) => <BookingRow key={b.id} b={b} />)
            ) : (
              <Empty>No bookings match this view.</Empty>
            ))}
          {tab === "Customers" && (
            <>
              <p className="text-xs text-zinc-600">
                Bookings are grouped by booking browser until accounts are enabled. Older bookings
                appear separately.
              </p>
              {groups.length ? (
                groups.map((group) => (
                  <details
                    className="space-y-3 rounded-2xl border border-zinc-200 bg-white p-4"
                    key={group[0].id}
                  >
                    <summary className="cursor-pointer text-sm">
                      <strong>{group[0].customer_name}</strong> · {group.length} bookings ·{" "}
                      {group.flatMap(casesFor).length} cases · Latest {date(group[0].created_at)}
                    </summary>
                    {group.map((b) => (
                      <BookingRow key={b.id} b={b} />
                    ))}
                  </details>
                ))
              ) : (
                <Empty>No customer records match this view.</Empty>
              )}
            </>
          )}
          {tab === "Technicians" && (
            <>
              <PartnerApplications />
              {partners
                .filter((t) => matches(t.name, t.trade, t.phone, t.area_name))
                .map((t) => {
                  const history = bookings.filter((b) => b.technician_id === t.id);
                  const reports = cases.filter(
                    (c) => c.item.partner === t.id && c.item.category === "Report technician",
                  );
                  return (
                    <details
                      key={t.id}
                      className="space-y-3 rounded-2xl border border-zinc-200 bg-white p-4 text-sm"
                    >
                      <summary className="cursor-pointer">
                        <strong>{t.name}</strong> · {t.trade} ·{" "}
                        {t.application?.status === "ACTIVE" || !t.application
                          ? t.status
                          : t.application.status}{" "}
                        · {reports.length} reports
                      </summary>
                      <p>
                        {t.area_name} · {t.phone} · Wallet {formatINR(t.wallet_balance)}
                      </p>
                      {reports.map(({ b, item }) => (
                        <CaseCard key={b.id} b={b} item={item} />
                      ))}
                      {history
                        .filter((b) => b.customer_rating)
                        .map((b) => (
                          <p className="break-words" key={b.id}>
                            ★ {b.customer_rating}/5 · {b.customer_review || "No comment"} · #{b.id}
                          </p>
                        ))}
                      <button className={button} onClick={() => go("Bookings", "All", t.name)}>
                        View bookings
                      </button>
                    </details>
                  );
                })}
            </>
          )}
          {tab === "Finance" && (
            <>
              <p className="rounded-xl bg-amber-50 p-4 text-sm text-amber-900">
                Manual reconciliation only. Record customer platform fees after checking an external
                receipt. Wallet credits are simulated. Gateway verification is pending.
              </p>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {[
                  ["Fees expected", money.expected],
                  ["Net wallet debits", money.wallet],
                  ["Customer fees logged", money.collected],
                  ["Refunds logged", money.refunded],
                ].map(([title, amount]) => (
                  <div className="rounded-xl bg-white p-4 text-xs" key={title}>
                    {title}
                    <strong className="mt-2 block text-lg">{formatINR(Number(amount))}</strong>
                  </div>
                ))}
              </div>
              {jobs
                .filter((b) => b.wallet_deducted || b.status === "COMPLETED")
                .map((b) => (
                  <BookingRow key={b.id} b={b} finance />
                ))}
              <h3 className="pt-4 text-sm font-bold">Wallet history</h3>
              {walletTransactions
                .filter((t) => matches(t.booking_id, name(t.technician_id), t.description))
                .map((t) => (
                  <div
                    key={t.id}
                    className="flex items-center justify-between gap-2 rounded-xl bg-white p-4 text-xs"
                  >
                    <div className="min-w-0 break-words">
                      <strong>{name(t.technician_id)}</strong> · {date(t.created_at)}
                      <p className="mt-1 text-zinc-600">
                        {t.description} {t.booking_id && " · #" + t.booking_id}
                      </p>
                    </div>
                    <strong>{formatINR(t.amount)}</strong>
                  </div>
                ))}
            </>
          )}
          {tab === "Settings" && <Settings />}
          {tab === "Demo tools" && <ExpoTools />}
        </section>
      </div>
    </main>
  );
}
