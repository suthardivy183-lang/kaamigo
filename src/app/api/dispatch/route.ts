import { after } from "next/server";
import { customerScope, pushUpdates } from "@/lib/push-server";
import { createHmac, randomBytes, randomUUID } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { DispatchError, transition, type DispatchCommand } from "@/lib/dispatch";
import type { Booking, Technician } from "@/types/kaamigo";

const devKey = randomBytes(32);
const attempts = new Map<string, { count: number; until: number }>();

function pinFor(id: string) {
  const secret = process.env.BOOKING_PIN_SECRET || process.env.AUTH_SECRET;
  if (!secret && process.env.VERCEL)
    throw new DispatchError("Configure BOOKING_PIN_SECRET before taking bookings.");
  const bytes = createHmac("sha256", secret || devKey)
    .update("kaamigo-job:" + id)
    .digest();
  return String(1000 + (bytes.readUInt32BE(0) % 9000));
}

function verifyPin(id: string, pin: string) {
  const now = Date.now();
  for (const [key, value] of attempts) if (value.until <= now) attempts.delete(key);
  const attempt = attempts.get(id) ?? { count: 0, until: now + 60000 };
  if (attempt.count >= 5) throw new DispatchError("Too many attempts. Wait a minute.");
  if (!/^KM-[A-F0-9]{16}$/.test(id) || pin !== pinFor(id)) {
    attempts.set(id, { ...attempt, count: attempt.count + 1 });
    throw new DispatchError("Incorrect start PIN. Ask the customer for the four digits.");
  }
}

async function commit(
  url: string,
  key: string,
  cmd: DispatchCommand,
  id: string,
  device?: string | null,
) {
  const db = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  const [pros, jobs, settings] = await Promise.all([
    db.from("technicians").select("*"),
    cmd.action === "assign" ||
    cmd.action === "request" ||
    cmd.action === "decline" ||
    cmd.action === "expire"
      ? db
          .from("bookings")
          .select("*")
          .in("status", ["REQUESTED", "ACCEPTED", "IN_PROGRESS", "BILLED"])
      : db.from("bookings").select("*").eq("id", id),
    cmd.action === "pay" || cmd.action === "request"
      ? db.from("demo_settings").select("demo_speed_mode,service_rules").eq("id", 1).single()
      : null,
  ]);
  if (pros.error || jobs.error || settings?.error) throw new Error("Load failed");
  const technicians = pros.data as Technician[];
  const bookings = jobs.data as Booking[];
  const result = transition(
    { technicians, bookings, demo_settings: settings?.data },
    cmd,
    Date.now(),
    id,
  );
  if (cmd.action === "request") result.booking.customer_feed = customerScope(device ?? null);
  if (cmd.action === "start") verifyPin(id, cmd.pin);
  const previous = bookings.find((b) => b.id === id);
  const watched = technicians.filter(
    (t) => t.id === result.booking.technician_id || t.id === previous?.technician_id,
  );
  const { error } = await db.rpc("commit_dispatch", {
    before_job: previous ?? null,
    after_job: result.booking,
    before_pros: watched,
    after_pros: result.changed,
    debit: result.transaction ?? null,
  });
  if (error) {
    if (error.code === "23505" || error.code === "40001")
      throw new DispatchError("Availability changed. Refresh and try again.");
    throw new Error("Booking migration or database unavailable.");
  }
  return result;
}

// Optional scheduler endpoint. Re-read each offer because the previous commit
// may have reserved the next candidate in this same service area.
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== "Bearer " + secret) {
    return new Response(null, { status: 401 });
  }
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return new Response(null, { status: 503 });
  const db = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data, error } = await db
    .from("bookings")
    .select("id,technician_id")
    .eq("status", "REQUESTED")
    .lte("offer_expires_at", new Date().toISOString())
    .order("offer_expires_at")
    .limit(25);
  if (error) return new Response(null, { status: 503 });
  let processed = 0;
  for (const row of data) {
    try {
      await commit(url, key, { action: "expire", id: row.id, partner: row.technician_id }, row.id);
      processed++;
    } catch (err) {
      if (!(err instanceof DispatchError)) return new Response(null, { status: 503 });
    }
  }
  await pushUpdates();
  return Response.json({ processed });
}

export async function POST(req: Request) {
  try {
    if (!req.headers.get("content-type")?.startsWith("application/json"))
      return new Response(null, { status: 415 });
    const cmd = (await req.json()) as DispatchCommand;
    if (
      !cmd ||
      ![
        "request",
        "start",
        "accept",
        "decline",
        "expire",
        "cancel",
        "signal",
        "file",
        "review",
        "ledger",
        "assign",
        "bill",
        "pay",
      ].includes(cmd.action)
    ) {
      return Response.json({ error: "Invalid booking command." }, { status: 400 });
    }
    const id =
      cmd.action === "request"
        ? "KM-" + randomUUID().replaceAll("-", "").slice(0, 16).toUpperCase()
        : cmd.id;
    const pin = cmd.action === "request" ? pinFor(id) : undefined;
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!url || !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || url.includes("your-project")) {
      // Local demo owns the snapshot. Only issue/verify PINs on the server.
      if (cmd.action === "start") verifyPin(id, cmd.pin);
      return Response.json({ id, pin });
    }
    if (!key) throw new DispatchError("Server booking configuration is incomplete.");
    if (
      ["review", "ledger", "assign"].includes(cmd.action) &&
      process.env.KAAMIGO_DEMO_ADMIN !== "true"
    )
      return Response.json(
        { error: "Cloud admin changes are disabled. Enable only in a trusted demo." },
        { status: 403 },
      );
    const result = await commit(url, key, cmd, id, req.headers.get("x-kaamigo-device"));
    after(() => pushUpdates(result.booking));
    return Response.json({
      id,
      pin,
      previousBalance: result.previousBalance,
      deductedAmount: cmd.action === "start" ? result.booking.platform_fee_tech : undefined,
      missedPings: result.changed[0]?.missed_pings,
    });
  } catch (error) {
    const expected = error instanceof DispatchError;
    return Response.json(
      { error: expected ? error.message : "Booking service unavailable. Please retry." },
      { status: expected ? 409 : 503 },
    );
  }
}
