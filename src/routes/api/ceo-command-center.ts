import { createFileRoute } from "@tanstack/react-router";
import { authErrorResponse, requireCEORequest } from "@/lib/ceo-command-center-server";

export const Route = createFileRoute("/api/ceo-command-center")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        try {
          const { db, userClient } = await requireCEORequest(request);
          const now = new Date();
          const todayStart = new Date(now);
          todayStart.setHours(0, 0, 0, 0);
          const thirtyDaysAgo = new Date(now);
          thirtyDaysAgo.setDate(now.getDate() - 30);

          const [payments, subscribers, profiles, sources, highlights, assets, queue, captureJobs, supplierProfiles, supplierLeads, supplierFeeds, fulfillmentOrders, bigoHosts, recentHighlights, recentJobs, recentQueue, externalSources, externalQueue] = await Promise.all([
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
            db.from("resofit_external_business_sources").select("*").order("updated_at",{ascending:false}).limit(1000),
            db.from("resofit_external_discovery_queue").select("*").order("priority",{ascending:false}).limit(1000),
          ]);
          const results = [payments, subscribers, profiles, sources, highlights, assets, queue, captureJobs, supplierProfiles, supplierLeads, supplierFeeds, fulfillmentOrders, bigoHosts, recentHighlights, recentJobs, recentQueue, externalSources, externalQueue];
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
          const external = { rows: externalSources.data ?? [], queue: externalQueue.data ?? [] };
          return Response.json({ ok: true, generatedAt: now.toISOString(), snapshot, bigo, external }, { headers: { "cache-control": "private, no-store" } });
        } catch (error) {
          return authErrorResponse(error);
        }
      },
      POST: async ({ request }) => {
        try {
          const { db, userClient } = await requireCEORequest(request);
          const body = await request.json().catch(() => ({}));
          const action = String(body.action ?? "");
          if (action === "external_run_queue") {
            const { data, error } = await userClient.functions.invoke("resofit-external-discovery-processor", { body: { action: "process_batch", limit: 3 } });
            if (error || data?.error) throw new Error("external_queue_failed");
            return Response.json({ ok: true, result: data });
          }
          if (action === "external_discover") {
            const queries = [
              "gyms fitness pools spas wellness booking Port Harcourt Nigeria official contact",
              "fitness equipment suppliers supplements sports nutrition Nigeria official contact",
              "physiotherapy rehabilitation massage recovery wellness clinics Nigeria",
              "personal trainers yoga pilates gym memberships Nigeria",
              "hotel swimming pools recreational centers spa fitness Port Harcourt",
            ];
            const found: Array<{url:string;title:string;description:string;query:string;raw:unknown}> = [];
            for (const query of queries) {
              const { data, error } = await userClient.functions.invoke("firecrawl-intelligence-gateway", { body: { action: "search", query, limit: 10, lang: "en", country: "ng", observation_type: "external_business_discovery" } });
              if (error || data?.error) throw new Error("external_discovery_failed");
              const root = data?.result?.data ?? data?.result ?? {};
              const items = Array.isArray(root) ? root : (root.web || root.results || root.data || []);
              for (const item of items) {
                const url = String(item.url || item.link || "");
                if (/^https?:\/\//i.test(url)) found.push({ url, title: String(item.title || url), description: String(item.description || item.snippet || "").slice(0,300), query, raw: item });
              }
            }
            const unique = [...new Map(found.map(item => [item.url.replace(/\/$/, ""), item])).values()];
            return Response.json({ ok: true, hits: unique });
          }
          if (action === "external_import") {
            const url = String(body.url ?? "");
            if (!/^https?:\/\//i.test(url)) return Response.json({ error: "invalid_source_url" }, { status: 400 });
            const name = String(body.title ?? url).trim().slice(0,200) || url;
            const host = new URL(url).hostname;
            const slug = (value:string) => value.toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"").slice(0,80);
            const { error } = await db.from("resofit_external_business_sources").upsert({
              source_key: slug(name)+"-"+slug(host), business_name: name, business_type: "external_business",
              categories: ["external discovery"], country: "Nigeria", website_url: url, source_url: url,
              source_name: "Firecrawl", source_evidence: { query: String(body.query ?? ""), description: String(body.description ?? "").slice(0,1000), discovered_at: new Date().toISOString() },
              metadata: { search_result: body.raw ?? null }, verification_status: "discovered", partnership_status: "prospect",
              ingest_status: "queued", last_checked_at: new Date().toISOString(),
            }, { onConflict: "source_key" });
            if (error) throw new Error("external_import_failed");
            return Response.json({ ok: true });
          }
          if (action === "external_enrich") {
            const id = String(body.id ?? "");
            const { data: row, error: readError } = await db.from("resofit_external_business_sources").select("*").eq("id", id).maybeSingle();
            if (readError || !row) throw new Error("external_source_not_found");
            const { data, error } = await userClient.functions.invoke("firecrawl-intelligence-gateway", { body: { action: "scrape", source_url: row.website_url || row.source_url, formats: ["markdown"], onlyMainContent: true, observation_type: "external_business_contact_enrichment" } });
            if (error || data?.error) throw new Error("external_enrichment_failed");
            const root = data?.result?.data ?? data?.result ?? {};
            const markdown = String(root.markdown || root.content || "");
            const unique = (values:string[]) => [...new Set(values)];
            const emails = unique(markdown.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi) || []).slice(0,10);
            const phones = unique(markdown.match(/(?:\+?\d[\d ().-]{7,}\d)/g) || []).filter(value => value.replace(/\D/g,"").length >= 9 && value.replace(/\D/g,"").length <= 15).slice(0,10);
            const social:Record<string,string> = {};
            const socialPattern = /https?:\/\/(?:www\.)?(?:instagram\.com|facebook\.com|linkedin\.com|tiktok\.com|youtube\.com|x\.com|twitter\.com|wa\.me)\/[A-Za-z0-9_./?=&%-]+/gi;
            for (const value of markdown.match(socialPattern) || []) { const host = new URL(value).hostname.replace(/^www\./,""); const key = host === "wa.me" ? "whatsapp" : host.split(".")[0]; if (!social[key]) social[key] = value; }
            const patch:Record<string,unknown> = {
              social_links: { ...(row.social_links || {}), ...social },
              source_evidence: { ...(row.source_evidence || {}), scraped_url: row.website_url || row.source_url, scraped_at: new Date().toISOString(), firecrawl_event_id: data?.event?.id || null, extracted_emails: emails, extracted_phone_candidates: phones, markdown_excerpt: markdown.slice(0,5000) },
              last_checked_at: new Date().toISOString(), updated_at: new Date().toISOString(),
            };
            if (!row.email && emails.length) patch.email = emails[0];
            if (!row.phone && phones.length) patch.phone = phones[0];
            if (row.verification_status === "discovered") patch.verification_status = "public_source_checked";
            patch.ingest_status = (emails.length || phones.length || Object.keys(social).length) ? "needs_review" : row.ingest_status;
            const { error: updateError } = await db.from("resofit_external_business_sources").update(patch).eq("id", id);
            if (updateError) throw new Error("external_enrichment_save_failed");
            return Response.json({ ok: true, emailCandidates: emails.length, phoneCandidates: phones.length, socialCandidates: Object.keys(social).length });
          }
          if (action === "external_set_status") {
            const id = String(body.id ?? "");
            const field = ["verification_status","partnership_status","ingest_status"].includes(String(body.field)) ? String(body.field) : "";
            const value = String(body.value ?? "").slice(0,80);
            if (!field || !id || !value) return Response.json({ error: "invalid_status_update" }, { status: 400 });
            const { error } = await db.from("resofit_external_business_sources").update({ [field]: value, updated_at: new Date().toISOString() }).eq("id", id);
            if (error) throw new Error("external_status_update_failed");
            return Response.json({ ok: true });
          }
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
