import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const URL = Deno.env.get("SUPABASE_URL") ?? "";
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
const ALLOWED = (origin: string) => origin === "https://dashboard.resofit.fit" ||
  /^https:\/\/reso-dash-[a-z0-9-]+-resonancefitnessng-2206\.vercel\.app$/.test(origin);
const headers = (origin: string) => ({
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Vary": "Origin",
  ...(ALLOWED(origin) ? { "Access-Control-Allow-Origin": origin } : {}),
});
const json = (body: unknown, status = 200, origin = "") =>
  new Response(JSON.stringify(body), { status, headers: { ...headers(origin), "Content-Type": "application/json", "Cache-Control": "no-store" } });

const MEMBER_FIELDS = "id,user_id,canonical_name,tier,day_count,xp_total,current_phase,location,primary_objective,equipment_access,dietary_restrictions,profile_verified";

const admin = URL && SERVICE_KEY
  ? createClient(URL, SERVICE_KEY, { auth: { persistSession: false, autoRefreshToken: false } })
  : null;

async function ensureMemberState(user: any) {
  if (!admin) throw new Error("MEMBER_SERVICE_NOT_CONFIGURED");
  const fields = MEMBER_FIELDS;
  const existing = await admin.from("resofit_member_states").select(fields).eq("user_id", user.id).maybeSingle();
  if (existing.error) throw new Error("MEMBER_STATE_READ_FAILED");
  if (existing.data) return existing.data;

  const metadataName = typeof user.user_metadata?.full_name === "string" ? user.user_metadata.full_name.trim() : "";
  const emailName = typeof user.email === "string" ? user.email.split("@")[0] : "";
  const canonicalName = (metadataName || emailName || "ResoFit Member").slice(0, 120);
  const inserted = await admin.from("resofit_member_states").insert({
    user_id: user.id,
    canonical_name: canonicalName,
    profile_verified: false,
    tier: "Foundation",
    gender: null,
    age_cohort: null,
    country_code: null,
    primary_objective: "Awaiting onboarding",
    target_timeline_weeks: null,
    location: null,
    budget_tier: null,
    equipment_access: null,
    dietary_restrictions: [],
    elemental_affinity: null,
    lineage_nutrition_basis: null,
    current_phase: "onboarding",
    day_count: 1,
    xp_total: 0,
    milestones_achieved: [],
    current_state_description: "Awaiting member onboarding",
    next_best_state_description: "Complete onboarding to personalize your journey",
  }).select(fields).single();

  if (!inserted.error && inserted.data) return inserted.data;
  // A concurrent first-login request may have won the unique user_id insert.
  if (inserted.error?.code === "23505") {
    const raced = await admin.from("resofit_member_states").select(fields).eq("user_id", user.id).maybeSingle();
    if (!raced.error && raced.data) return raced.data;
  }
  throw new Error("MEMBER_STATE_PROVISION_FAILED");
}

function validStringArray(value: unknown, maxItems = 15): string[] | null {
  if (!Array.isArray(value) || value.length > maxItems) return null;
  if (value.some((item) => typeof item !== "string" || !item.trim() || item.length > 50)) return null;
  return value.map((item) => item.trim());
}

Deno.serve(async (req: Request) => {
  const origin = req.headers.get("origin") ?? "";
  if (req.method === "OPTIONS") {
    if (!ALLOWED(origin)) return new Response(null, { status: 403, headers: { "Vary": "Origin" } });
    return new Response(null, { status: 204, headers: headers(origin) });
  }
  if (req.method !== "POST") return json({ error: "POST_REQUIRED" }, 405, origin);
  if (origin && !ALLOWED(origin)) return json({ error: "ORIGIN_NOT_ALLOWED" }, 403, origin);
  if (!admin) return json({ error: "MEMBER_SERVICE_NOT_CONFIGURED" }, 503, origin);

  const authorization = req.headers.get("Authorization") ?? "";
  if (!authorization.startsWith("Bearer ")) return json({ error: "AUTHENTICATION_REQUIRED" }, 401, origin);
  const token = authorization.slice(7);
  const { data: authData, error: authError } = await admin.auth.getUser(token);
  const user = authData?.user;
  if (authError || !user?.id) return json({ error: "INVALID_SESSION" }, 401, origin);

  let body: Record<string, unknown> = {};
  try {
    const raw = await req.text();
    if (raw.length > 12000) return json({ error: "REQUEST_TOO_LARGE" }, 413, origin);
    body = raw ? JSON.parse(raw) : {};
    if (!body || typeof body !== "object" || Array.isArray(body)) throw new Error("INVALID_BODY");
  } catch {
    return json({ error: "INVALID_JSON" }, 400, origin);
  }

  try {
    const member = await ensureMemberState(user);
    const action = String(body.action ?? "provision");
    if (action === "provision") return json({ ok: true, member }, 200, origin);

    if (action === "checkin_list") {
      const { data, error } = await admin.from("resofit_member_checkins")
        .select("id,measured_at,weight_kg,waist_cm,arm_cm,energy")
        .eq("user_id", user.id)
        .order("measured_at", { ascending: false })
        .limit(30);
      if (error) return json({ error: "CHECKIN_HISTORY_UNAVAILABLE" }, 503, origin);
      return json({ ok: true, checkins: data ?? [] }, 200, origin);
    }

    if (action === "checkin_create") {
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
        .insert({ user_id: user.id, weight_kg: Number(weight.toFixed(2)), waist_cm: Number(waist.toFixed(2)), arm_cm: Number(arm.toFixed(2)), energy })
        .select("id,measured_at,weight_kg,waist_cm,arm_cm,energy")
        .single();
      if (error) return json({ error: "CHECKIN_SAVE_FAILED" }, 500, origin);
      return json({ ok: true, checkin: data }, 201, origin);
    }

    if (action !== "complete_onboarding") return json({ error: "UNKNOWN_ACTION" }, 400, origin);

    const intake = body.intake && typeof body.intake === "object" && !Array.isArray(body.intake)
      ? body.intake as Record<string, unknown> : null;
    const sku = String(body.product_sku ?? "").trim();
    if (!intake || !sku || sku.length > 120) return json({ error: "INTAKE_AND_VERIFIED_PRODUCT_REQUIRED" }, 400, origin);

    const age = Number(intake.age);
    const height = Number(intake.heightCm);
    const weight = Number(intake.weightKg);
    const days = Number(intake.daysPerWeek);
    const meals = Number(intake.mealsPerDay);
    const sex = String(intake.sex ?? "");
    const goal = String(intake.goal ?? "");
    const location = String(intake.location ?? "");
    const restrictions = validStringArray(intake.restrictions ?? []);
    const equipment = validStringArray(intake.equipment ?? []);
    if (!Number.isInteger(age) || age < 18 || age > 100 ||
        !["male", "female"].includes(sex) ||
        !Number.isFinite(height) || height < 130 || height > 230 ||
        !Number.isFinite(weight) || weight < 35 || weight > 250 ||
        !["cut", "recomp", "bulk"].includes(goal) ||
        !Number.isInteger(days) || days < 1 || days > 7 ||
        !Number.isInteger(meals) || meals < 1 || meals > 6 ||
        !["gym", "home", "hybrid"].includes(location) ||
        restrictions === null || equipment === null) {
      return json({ error: "INVALID_ONBOARDING_INTAKE" }, 400, origin);
    }

    const { data: entitlement, error: entitlementError } = await admin
      .from("resofit_entitlement_states")
      .select("entitlement_key")
      .eq("user_id", user.id)
      .eq("source_product", sku)
      .in("status", ["TRIAL", "ACTIVE", "GRACE"])
      .eq("access", "active")
      .limit(1)
      .maybeSingle();
    if (entitlementError) return json({ error: "ENTITLEMENT_CHECK_FAILED" }, 503, origin);
    if (!entitlement?.entitlement_key) return json({ error: "ACTIVE_PLAN_ENTITLEMENT_REQUIRED" }, 403, origin);

    const { data: savedPlan, error: planError } = await admin
      .from("resofit_personalized_plans")
      .select("id")
      .eq("user_id", user.id)
      .eq("entitlement_key", entitlement.entitlement_key)
      .eq("source_product", sku)
      .maybeSingle();
    if (planError) return json({ error: "SAVED_PLAN_CHECK_FAILED" }, 503, origin);
    if (!savedPlan?.id) return json({ error: "SAVED_PERSONALIZED_PLAN_REQUIRED" }, 409, origin);

    const objective = goal === "cut" ? "Fat loss" : goal === "bulk" ? "Muscle gain" : "Body recomposition";
    const fullName = typeof intake.fullName === "string" ? intake.fullName.trim().slice(0, 120) : "";
    const update: Record<string, unknown> = {
      primary_objective: objective,
      profile_verified: true,
      gender: sex === "male" ? "masculine" : "feminine",
      location,
      equipment_access: equipment.length ? "available" : "not_specified",
      dietary_restrictions: restrictions,
      current_state_description: "Personalized plan saved",
      next_best_state_description: "Complete your next scheduled session",
      updated_at: new Date().toISOString(),
    };
    if (fullName) update.canonical_name = fullName;

    const { data: updated, error: updateError } = await admin
      .from("resofit_member_states")
      .update(update)
      .eq("user_id", user.id)
      .select(MEMBER_FIELDS)
      .single();
    if (updateError || !updated) return json({ error: "MEMBER_PROFILE_UPDATE_FAILED" }, 500, origin);
    return json({ ok: true, member: updated, plan_id: savedPlan.id }, 200, origin);
  } catch (error) {
    console.error("member provision failed", error instanceof Error ? error.message : "unknown");
    return json({ error: "MEMBER_PROVISION_FAILED" }, 500, origin);
  }
});
