import { createFileRoute } from "@tanstack/react-router";
import { authErrorResponse, requireCEORequest } from "@/lib/ceo-command-center-server";

export const Route = createFileRoute("/api/ceo-command-center")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        try {
          const { db } = await requireCEORequest(request);
          const now = new Date();
          const todayStart = new Date(now);
          todayStart.setHours(0, 0, 0, 0);
          const thirtyDaysAgo = new Date(now);
          thirtyDaysAgo.setDate(now.getDate() - 30);

          const [payments, subscribers, profiles, sources, highlights, assets, queue, captureJobs, supplierProfiles, supplierLeads, supplierFeeds, fulfillmentOrders, bigoHosts, recentHighlights, recentJobs, recentQueue] = await Promise.all([
            db.from("payments").select("gross_amount,status,paid_at,created_at").gte("created_at", thirtyDaysAgo.toISOString()).limit(5000),
            db.from("resoflex_subscribers").select("id,payment_status").limit(5000),
            db.from("profiles").select("id").limit(5000),
            db.from("bigo_sources").select("id,active,capture_enabled").eq("active", true).eq("capture_enabled", true).limit(5000),
            db.from("resofit_live_highlights").select("id,status,created_at").gte("created_at", todayStart.toISOString()).limit(5000),
            db.from("content_asset_registry").select("id,qa_status,created_at").gte("created_at", todayStart.toISOString()).limit(5000),
            db.from("content_queue").select("id,status,created_at,published_at,safety_checked").limit(5000),
            db.from("bigo_capture_jobs").select("id,status,error_message,created_at").gte("created_at", todayStart.toISOString()).limit(5000),
            db.from("resofit_supplier_partner_profiles").select("id,verification_status").limit(5000),
            db.from("resofit_supplier_partner_leads").select("id,verification_status").limit(5000),
            db.from("resofit_supplier_inventory_feeds").select("id,status").limit(5000),
            db.from("resofit_supplier_fulfillment_orders").select("id,supplier_assignment_status,fulfillment_status").limit(5000),
            db.from("bigo_sources").select("bigo_id,source_url,display_name,active,capture_enabled,metadata").order("bigo_id").limit(2000),
            db.from("resofit_live_highlights").select("id,host_id,host_name,title,status,original_url,imagekit_url,created_at,error_message,metadata").order("created_at",{ascending:false}).limit(100),
            db.from("bigo_capture_jobs").select("id,status,error_message,created_at").order("created_at",{ascending:false}).limit(100),
            db.from("content_queue").select("id,title,status,platform,published_at,created_at").order("created_at",{ascending:false}).limit(100),
          ]);
          const results = [payments, subscribers, profiles, sources, highlights, assets, queue, captureJobs, supplierProfiles, supplierLeads, supplierFeeds, fulfillmentOrders, bigoHosts, recentHighlights, recentJobs, recentQueue];
          const failure = results.find((result) => result.error);
          if (failure?.error) throw new Error("command_center_data_unavailable");

          const paid = (payments.data ?? []).filter((row) => ["success", "paid", "completed"].includes(String(row.status ?? "").toLowerCase()));
          const queueRows = queue.data ?? [];
          const snapshot = {
            revenue30d: paid.reduce((sum, row) => sum + Number(row.gross_amount ?? 0), 0),
            revenueToday: paid.filter((row) => new Date(row.paid_at ?? row.created_at ?? 0) >= todayStart).reduce((sum, row) => sum + Number(row.gross_amount ?? 0), 0),
            payments30d: paid.length,
            subscribers: (subscribers.data ?? []).filter((row) => ["paid", "active", "success", "completed"].includes(String(row.payment_status ?? "").toLowerCase())).length,
            members: (profiles.data ?? []).length,
            activeHosts: (sources.data ?? []).length,
            highlightsToday: (highlights.data ?? []).length,
            assetsToday: (assets.data ?? []).length,
            queuedToday: queueRows.filter((row) => new Date(row.created_at) >= todayStart).length,
            publishedToday: queueRows.filter((row) => row.published_at && new Date(row.published_at) >= todayStart).length,
            blockedToday: (assets.data ?? []).filter((row) => ["blocked", "rejected", "quarantined", "hold"].includes(String(row.qa_status ?? "").toLowerCase())).length,
            failedCaptures: (captureJobs.data ?? []).filter((row) => ["failed", "error"].includes(String(row.status ?? "").toLowerCase())).length,
            queuedItems: queueRows.filter((row) => ["queued", "pending", "scheduled"].includes(String(row.status ?? "").toLowerCase())).length,
            verifiedSuppliers: (supplierProfiles.data ?? []).filter((row) => String(row.verification_status ?? "").toLowerCase() === "verified").length,
            supplierLeads: (supplierLeads.data ?? []).filter((row) => ["unverified", "contacted", "screening"].includes(String(row.verification_status ?? "").toLowerCase())).length,
            activeSupplierFeeds: (supplierFeeds.data ?? []).filter((row) => String(row.status ?? "").toLowerCase() === "active").length,
            fulfillmentPending: (fulfillmentOrders.data ?? []).filter((row) => !["delivered", "cancelled", "returned"].includes(String(row.fulfillment_status ?? "").toLowerCase())).length,
          };
          const bigo = {
            hosts: bigoHosts.data ?? [],
            highlights: recentHighlights.data ?? [],
            jobs: recentJobs.data ?? [],
            queue: recentQueue.data ?? [],
          };
          return Response.json({ ok: true, generatedAt: now.toISOString(), snapshot, bigo }, { headers: { "cache-control": "private, no-store" } });
        } catch (error) {
          return authErrorResponse(error);
        }
      },
      POST: async ({ request }) => {
        try {
          const { db } = await requireCEORequest(request);
          const body = await request.json().catch(() => ({}));
          const action = String(body.action ?? "");
          if (action === "save_host") {
            const id = String(body.bigo_id ?? "").trim();
            if (!/^[A-Za-z0-9_.-]{1,128}$/.test(id)) return Response.json({ error: "invalid_bigo_id" }, { status: 400 });
            const { data: existing, error: readError } = await db.from("bigo_sources").select("bigo_id,display_name,active,capture_enabled,metadata").eq("bigo_id", id).maybeSingle();
            if (readError) throw new Error("registry_read_failed");
            const metadata = { ...((existing?.metadata ?? {}) as Record<string, unknown>) };
            const attestation = String(body.attestation ?? "").trim();
            if (attestation) metadata.commercial_republication_attestation = {
              status: "user_authorized",
              statement: attestation.slice(0, 2000),
              attested_at: new Date().toISOString(),
              attestation_source: "CEO BIGO Ops dashboard",
            };
            const { error } = await db.from("bigo_sources").upsert({
              bigo_id: id,
              source_url: `https://www.bigo.tv/${encodeURIComponent(id)}`,
              display_name: String(body.display_name ?? "").trim().slice(0, 160) || existing?.display_name || id,
              active: existing?.active ?? true,
              capture_enabled: existing?.capture_enabled ?? true,
              metadata,
            }, { onConflict: "bigo_id" });
            if (error) throw new Error("registry_write_failed");
            return Response.json({ ok: true });
          }
          if (action === "toggle_host") {
            const id = String(body.bigo_id ?? "").trim();
            const field = body.field === "active" || body.field === "capture_enabled" ? body.field : null;
            if (!field || !/^[A-Za-z0-9_.-]{1,128}$/.test(id)) return Response.json({ error: "invalid_host_update" }, { status: 400 });
            const { data: existing, error: readError } = await db.from("bigo_sources").select("bigo_id,active,capture_enabled").eq("bigo_id", id).maybeSingle();
            if (readError || !existing) throw new Error("host_not_found");
            const { error } = await db.from("bigo_sources").update({ [field]: !existing[field] }).eq("bigo_id", id);
            if (error) throw new Error("host_update_failed");
            return Response.json({ ok: true, value: !existing[field] });
          }
          return Response.json({ error: "unsupported_action" }, { status: 400 });
        } catch (error) {
          return authErrorResponse(error);
        }
      },
    },
  },
});
