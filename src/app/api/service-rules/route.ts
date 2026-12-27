import { createClient } from "@supabase/supabase-js";
import { validRules } from "@/lib/operations";

export async function POST(req: Request) {
  if (process.env.KAAMIGO_DEMO_ADMIN !== "true") return new Response(null, { status: 403 });
  if (!req.headers.get("content-type")?.startsWith("application/json"))
    return new Response(null, { status: 415 });
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL,
    key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return new Response(null, { status: 503 });
  const rules = await req.json().catch(() => null);
  if (!validRules(rules)) return new Response(null, { status: 400 });
  const { customerFee, partnerFee, areaKm } = rules;
  const { error } = await createClient(url, key)
    .from("demo_settings")
    .update({
      service_rules: { customerFee, partnerFee, areaKm },
      updated_at: new Date().toISOString(),
    })
    .eq("id", 1)
    .select("id")
    .single();
  return new Response(null, { status: error ? 503 : 204 });
}
