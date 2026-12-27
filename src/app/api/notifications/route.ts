import { createHash } from "node:crypto";
import { customerScope, pushConfig, validSubscription } from "@/lib/push-server";

export async function POST(req: Request) {
  const config = pushConfig();
  if (!config) return new Response(null, { status: 503 });
  if (!req.headers.get("content-type")?.startsWith("application/json"))
    return new Response(null, { status: 415 });
  const body = await req.json().catch(() => null);
  const device = customerScope(req.headers.get("x-kaamigo-device"));
  if (
    !device ||
    !body ||
    !["enable", "disable"].includes(body.action) ||
    (body.partner !== undefined &&
      (typeof body.partner !== "string" || !/^[\w-]{1,100}$/.test(body.partner)))
  )
    return new Response(null, { status: 400 });
  const { db } = config;
  const scope = body.partner ? "partner:" + body.partner : device;
  const id = createHash("sha256")
    .update(device + "|" + scope)
    .digest("hex");
  if (body.action === "disable") {
    const { error } = await db.from("push_devices").delete().eq("id", id);
    return new Response(null, { status: error ? 503 : 204 });
  }
  const sub = body.subscription;
  if (!validSubscription(sub)) return new Response(null, { status: 400 });
  if (body.partner) {
    const { data, error } = await db
      .from("technicians")
      .select("id")
      .eq("id", body.partner)
      .eq("verified", true)
      .maybeSingle();
    if (!data || error) return new Response(null, { status: error ? 503 : 400 });
  }
  const subscription = {
    endpoint: sub.endpoint,
    keys: { auth: sub.keys.auth, p256dh: sub.keys.p256dh },
  };
  const { error } = await db
    .from("push_devices")
    .upsert({ id, scope, subscription, created_at: new Date().toISOString() });
  return new Response(null, { status: error ? 503 : 204 });
}
