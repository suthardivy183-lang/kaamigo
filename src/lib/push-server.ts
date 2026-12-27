import { createHash } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { sendNotification, type PushSubscription } from "web-push";
import { devicePayload, notices } from "@/lib/notifications";
import type { Booking } from "@/types/kaamigo";

const hash = (value: string) => createHash("sha256").update(value).digest("hex");
export function customerScope(device: string | null) {
  return device && /^[a-f0-9-]{36}$/i.test(device) ? "customer:" + hash(device) : null;
}
export function pushConfig() {
  const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const privateKey = process.env.VAPID_PRIVATE_KEY;
  const subject = process.env.VAPID_SUBJECT;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!publicKey || !privateKey || !subject || !url || !key) return null;
  return {
    vapidDetails: { publicKey, privateKey, subject },
    db: createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } }),
  };
}
type Config = NonNullable<ReturnType<typeof pushConfig>>;
export function validSubscription(sub: PushSubscription) {
  if (
    typeof sub?.endpoint !== "string" ||
    sub.endpoint.length > 2048 ||
    !/^[A-Za-z0-9_-]{87}$/.test(sub.keys?.p256dh ?? "") ||
    !/^[A-Za-z0-9_-]{22}$/.test(sub.keys?.auth ?? "")
  )
    return false;
  try {
    const url = new URL(sub.endpoint);
    return (
      url.protocol === "https:" &&
      !url.port &&
      !url.username &&
      !url.password &&
      (["fcm.googleapis.com", "updates.push.services.mozilla.com", "web.push.apple.com"].includes(
        url.hostname,
      ) ||
        url.hostname.endsWith(".notify.windows.com") ||
        url.hostname.endsWith(".push.apple.com"))
    );
  } catch {
    return false;
  }
}

async function deliver(config: Config, booking: Booking, now: number) {
  const { db, vapidDetails } = config;
  const partner = booking.technician_id;
  if (!partner) return;
  const scopes = ["partner:" + partner];
  if (booking.customer_feed?.startsWith("customer:")) scopes.push(booking.customer_feed);
  const { data, error } = await db.from("push_devices").select("*").in("scope", scopes);
  if (error) throw new Error("Push devices unavailable");
  await Promise.all(
    data.map(async (device) => {
      const role = device.scope === scopes[0] ? partner : undefined;
      const items = notices(booking, role, now).filter(
        (n) => n.at >= Date.parse(device.created_at) && n.until > now,
      );
      for (const item of items) {
        const receipt = { device_id: device.id, event_id: item.id };
        const { error: claim } = await db.from("push_deliveries").insert(receipt);
        if (claim?.code === "23505") continue;
        if (claim) throw new Error("Push delivery storage unavailable");
        try {
          await sendNotification(device.subscription, JSON.stringify(devicePayload(item, role)), {
            vapidDetails,
            TTL: Math.max(1, Math.ceil((item.until - now) / 1000)),
            timeout: 8000,
          });
        } catch (err) {
          const code = (err as { statusCode?: number }).statusCode;
          if (code === 404 || code === 410) {
            await db
              .from("push_devices")
              .delete()
              .eq("id", device.id)
              .eq("created_at", device.created_at);
            return;
          }
          await db.from("push_deliveries").delete().match(receipt);
          console.warn("Web Push delivery failed", code ?? "network");
        }
      }
    }),
  );
}

export async function pushUpdates(booking?: Booking) {
  const config = pushConfig();
  if (!config) return;
  const now = Date.now();
  if (booking) return deliver(config, booking, now);
  // Cron retries recent events and finds reminders even when all tabs are closed.
  const { db } = config;
  const { data, error } = await db
    .from("bookings")
    .select(
      "id,technician_id,status,activity,customer_feed,visit_at,warranty_expires_at,offer_expires_at,cancel_reason",
    )
    .or(
      `updated_activity_at.gte.${now - 3600000},and(status.eq.ACCEPTED,visit_at.gt.${now},visit_at.lte.${now + 1800000}),and(status.eq.COMPLETED,warranty_expires_at.gt.${new Date(now).toISOString()},warranty_expires_at.lte.${new Date(now + 86400000).toISOString()})`,
    );
  if (error) throw new Error("Push schedule unavailable");
  for (const job of data) await deliver(config, job as Booking, now);
  await db
    .from("push_deliveries")
    .delete()
    .lt("created_at", new Date(now - 3 * 86400000).toISOString());
}
