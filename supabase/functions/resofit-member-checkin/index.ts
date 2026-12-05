import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const URL = Deno.env.get("SUPABASE_URL") ?? "";
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
const allowedOrigin = (origin: string) => origin === "https://dashboard.resofit.fit" ||
  /^https:\/\/reso-dash-[a-z0-9-]+-resonancefitnessng-2206\.vercel\.app$/.test(origin);
const cors = (origin: string) => ({
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Vary": "Origin",
  ...(allowedOrigin(origin) ? { "Access-Control-Allow-Origin": origin } : {}),
});
const json = (body: unknown, status = 200, origin = "") =>
  new Response(JSON.stringify(body), { status, headers: { ...cors(origin), "Content-Type": "application/json", "Cache-Control": "no-store" } });
const admin = URL && SERVICE_KEY
  ? createClient(URL, SERVICE_KEY, { auth: { persistSession: false, autoRefreshToken: false } })
  : null;

Deno.serve(async (req: Request) => {
  const origin = req.headers.get("origin") ?? "";
  if (req.method === "OPTIONS") {
    if (!allowedOrigin(origin)) return new Response(null, { status: 403, headers: { "Vary": "Origin" } });
    return new Response(null, { status: 204, headers: cors(origin) });
  }
  if (req.method !== "POST") return json({ error: "POST_REQUIRED" }, 405, origin);
  if (origin && !allowedOrigin(origin)) return json({ error: "ORIGIN_NOT_ALLOWED" }, 403, origin);
  if (!admin) return json({ error: "CHECKIN_SERVICE_NOT_CONFIGURED" }, 503, origin);

  const authorization = req.headers.get("Authorization") ?? "";
  if (!authorization.startsWith("Bearer ")) return json({ error: "AUTHENTICATION_REQUIRED" }, 401, origin);
  const { data: authData, error: authError } = await admin.auth.getUser(authorization.slice(7));
  const user = authData?.user;
  if (authError || !user?.id) return json({ error: "INVALID_SESSION" }, 401, origin);

  let body: Record<string, unknown>;
  try {
    const raw = await req.text();
    if (new TextEncoder().encode(raw).length > 4000) return json({ error: "REQUEST_TOO_LARGE" }, 413, origin);
    body = JSON.parse(raw);
    if (!body || typeof body !== "object" || Array.isArray(body)) throw new Error("INVALID_BODY");
  } catch {
    return json({ error: "INVALID_JSON" }, 400, origin);
  }

  try {
    const action = String(body.action ?? "list");
    if (action === "list") {
      const { data, error } = await admin.from("resofit_member_checkins")
        .select("id,measured_at,weight_kg,waist_cm,arm_cm,energy")
        .eq("user_id", user.id)
        .order("measured_at", { ascending: false })
        .limit(30);
      if (error) throw error;
      return json({ ok: true, checkins: data ?? [] }, 200, origin);
    }
    if (action !== "create") return json({ error: "UNKNOWN_ACTION" }, 400, origin);

    const weight = Number(body.weight_kg);
    const waist = Number(body.waist_cm);
    const arm = Number(body.arm_cm);
    const energy = Number(body.energy);
    if (!Number.isFinite(weight) || weight < 25 || weight > 350 ||
        !Number.isFinite(waist) || waist < 30 || waist > 250 ||
        !Number.isFinite(arm) || arm < 10 || arm > 100 ||
        !Number.isInteger(energy) || energy < 1 || energy > 10) {
      return json({ error: "INVALID_CHECKIN_MEASUREMENTS" }, 400, origin);
    }

    const { data, error } = await admin.from("resofit_member_checkins")
      .insert({
        user_id: user.id,
        weight_kg: Number(weight.toFixed(2)),
        waist_cm: Number(waist.toFixed(2)),
        arm_cm: Number(arm.toFixed(2)),
        energy,
      })
      .select("id,measured_at,weight_kg,waist_cm,arm_cm,energy")
      .single();
    if (error) throw error;
    return json({ ok: true, checkin: data }, 201, origin);
  } catch (error) {
    console.error("member check-in failed", error instanceof Error ? error.message : "unknown");
    return json({ error: "CHECKIN_REQUEST_FAILED" }, 500, origin);
  }
});
