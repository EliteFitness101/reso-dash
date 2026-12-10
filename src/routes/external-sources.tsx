import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useAuth } from "@/lib/auth-context";
import { CEOCommandNav } from "@/components/CEOCommandNav";
import { RefreshCw, Search, ShieldCheck, Sparkles, ExternalLink } from "lucide-react";

export const Route = createFileRoute("/external-sources")({ component: ExternalSourcesPage });
type Row = Record<string, any>;
type Hit = { url: string; title: string; description: string; query: string; raw: any };
const queries = [
  "gyms fitness pools spas wellness booking Port Harcourt Nigeria official contact",
  "fitness equipment suppliers supplements sports nutrition Nigeria official contact",
  "physiotherapy rehabilitation massage recovery wellness clinics Nigeria",
  "personal trainers yoga pilates gym memberships Nigeria",
  "hotel swimming pools recreational centers spa fitness Port Harcourt",
];
const slug = (s:string) => s.toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"").slice(0,80);
const unique = (a:string[]) => [...new Set(a)];
function ExternalSourcesPage() {
  const auth = useAuth();
  const privileged = Boolean(auth.session && auth.isSuperAdmin && auth.twoFactorVerified);
  const [rows,setRows] = useState<Row[]>([]);
  const [discoveryQueue,setDiscoveryQueue] = useState<Row[]>([]);
  const [hits,setHits] = useState<Hit[]>([]);
  const [q,setQ] = useState("");
  const [filter,setFilter] = useState("all");
  const [busy,setBusy] = useState("");
  const [error,setError] = useState("");
  const [notice,setNotice] = useState("");
  const [last,setLast] = useState("");
  const api = async (body?: Record<string, unknown>) => {
    if (!auth.session) throw new Error("Sign in again to continue.");
    const response = await fetch("/api/ceo-command-center", {
      method: body ? "POST" : "GET",
      headers: { Authorization: `Bearer ${auth.session.access_token}`, ...(body ? { "content-type": "application/json" } : {}) },
      body: body ? JSON.stringify(body) : undefined,
      cache: "no-store",
    });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok || !payload.ok) throw new Error(payload.error || "Secure command-center request failed.");
    return payload;
  };
  const load = async () => {
    if (!privileged) return;
    setBusy("load"); setError("");
    try {
      const payload = await api();
      setRows((payload.external?.rows || []) as Row[]);
      setDiscoveryQueue((payload.external?.queue || []) as Row[]);
      setLast(new Date(payload.generatedAt || Date.now()).toLocaleString("en-NG"));
    } catch (e) { setError(e instanceof Error ? e.message : "External source records could not be loaded."); }
    finally { setBusy(""); }
  };
  useEffect(()=>{ if(privileged) void load(); else { setRows([]); setDiscoveryQueue([]); } },[auth.session?.access_token,privileged]);
  const runQueue = async () => {
    if(!privileged)return;setBusy("queue");setError("");setNotice("");
    try{
      const result=await api({action:"external_run_queue"});
      setNotice("Discovery batch finished: "+Number(result.result?.completed||0)+" jobs completed; "+Number(result.result?.retry_wait||0)+" waiting for retry.");
      await load();
    }catch(e){setError(e instanceof Error?e.message:"Discovery batch failed.");}finally{setBusy("");}
  };
  const discover = async () => {
    if(!privileged)return;setBusy("discover");setError("");setNotice("");setHits([]);
    try {
      const result=await api({action:"external_discover"});
      setHits((result.hits||[]) as Hit[]);
      setNotice("Search completed. Candidate records remain unverified until reviewed.");
    } catch(e){setError(e instanceof Error?e.message:"Firecrawl search failed.");} finally{setBusy("");}
  };
  const importHit = async (h:Hit) => {
    if(!privileged)return;setBusy("import");setError("");setNotice("");
    try{
      await api({action:"external_import",url:h.url,title:h.title,description:h.description,query:h.query,raw:h.raw});
      setHits(old=>old.filter(x=>x.url!==h.url));setNotice("Imported as an unverified prospect: "+h.title);await load();
    }catch(e){setError(e instanceof Error?e.message:"Import failed.");}finally{setBusy("");}
  };
  const enrich = async (row:Row) => {
    if(!privileged)return;setBusy("enrich");setError("");setNotice("");
    try{
      const result=await api({action:"external_enrich",id:row.id});
      setNotice("Enriched "+row.business_name+": "+Number(result.emailCandidates||0)+" email candidates, "+Number(result.phoneCandidates||0)+" phone candidates, "+Number(result.socialCandidates||0)+" social URLs. Review before outreach.");await load();
    }catch(e){setError(e instanceof Error?e.message:"Scrape/enrichment failed.");}finally{setBusy("");}
  };
  const setStatus = async (row:Row,field:string,value:string) => {
    if(!privileged)return;setBusy("status");
    try{await api({action:"external_set_status",id:row.id,field,value});setNotice("Status saved for "+row.business_name);await load();}
    catch(e){setError(e instanceof Error?e.message:"Status update failed.");}finally{setBusy("");}
  };
  const visible=rows.filter(r=>(!q||[r.business_name,r.business_type,r.city,r.state,r.email,r.phone,r.website_url].join(" ").toLowerCase().includes(q.toLowerCase()))&&(filter==="all"||[r.verification_status,r.partnership_status,r.ingest_status,r.business_type].includes(filter)));
  return <main className="min-h-screen bg-[#08090b] text-white"><div className="mx-auto max-w-[1450px] space-y-5 px-4 py-6">
    <header className="rounded-3xl border border-amber-200/25 bg-white/[0.035] p-6"><div className="flex flex-wrap items-start justify-between gap-4"><div><p className="text-xs uppercase tracking-[0.28em] text-amber-200">ResoFit · CEO resources</p><h1 className="mt-2 text-3xl font-semibold">External Business Sources</h1><p className="mt-2 max-w-3xl text-sm text-white/55">Commerce, gyms, pools, spas, wellness, supplements, booking services, suppliers and public business contacts. Discovered contacts remain unverified until reviewed.</p></div><div className="flex gap-2"><button onClick={()=>void load()} className="inline-flex items-center gap-2 rounded-xl border border-white/15 px-3 py-2 text-xs"><RefreshCw size={14}/>Refresh</button><button onClick={()=>void discover()} disabled={!!busy} className="inline-flex items-center gap-2 rounded-xl bg-amber-200 px-3 py-2 text-xs font-bold text-black"><Search size={14}/>{busy==="discover"?"Searching…":"Discover with Firecrawl"}</button></div></div><CEOCommandNav active="sources" /><p className="mt-3 text-[10px] text-white/35">Signed in: {auth.email} · Last refreshed: {last}</p></header>
    {error&&<div className="rounded-xl border border-rose-400/30 p-3 text-sm text-rose-200">{error}</div>}{notice&&<div className="rounded-xl border border-emerald-400/25 p-3 text-sm text-emerald-100">{notice}</div>}
    <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">{[["Records",rows.length],["Source checked",rows.filter(r=>r.verification_status!=="discovered").length],["Contact channels",rows.filter(r=>r.email||r.phone||r.whatsapp).length],["Active partners",rows.filter(r=>r.partnership_status==="active").length],["Needs review",rows.filter(r=>r.ingest_status==="needs_review"||r.verification_status==="discovered").length]].map(([label,value])=><article key={String(label)} className="rounded-2xl border border-white/10 p-4"><div className="text-xs text-white/45">{label}</div><div className="mt-2 text-2xl font-semibold">{value}</div></article>)}</section>
    <section className="rounded-2xl border border-amber-200/20 p-4"><div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="font-semibold">Nigeria-wide discovery queue</h2><p className="mt-1 text-xs text-white/50">37 states and FCT · 12 business categories · queued work is distinct from completed live discovery.</p></div><div className="flex gap-2"><button onClick={()=>void runQueue()} disabled={!!busy} className="rounded-lg bg-amber-200 px-3 py-2 text-xs font-bold text-black disabled:opacity-50">{busy==="queue"?"Running batch…":"Run discovery batch"}</button><a href="https://dashboard.resofit.fit/v12-engine" className="rounded-lg border border-white/15 px-3 py-2 text-xs">V12 integrations</a></div></div><div className="mt-3 grid gap-3 sm:grid-cols-4">{[["Queue jobs",discoveryQueue.length],["Jurisdictions",new Set(discoveryQueue.map(x=>x.state)).size],["Categories",new Set(discoveryQueue.map(x=>x.business_category)).size],["Completed",discoveryQueue.filter(x=>x.status==="completed").length]].map(([label,value])=><div key={String(label)} className="rounded-xl border border-white/10 p-3"><div className="text-xs text-white/45">{label}</div><div className="mt-1 text-xl font-semibold">{value}</div></div>)}</div><p className="mt-3 text-xs text-amber-100/80">{discoveryQueue.filter(x=>x.status==="queued").length} jobs queued · {discoveryQueue.filter(x=>x.status==="running").length} running · {discoveryQueue.filter(x=>x.status==="retry_wait").length} waiting for retry · {discoveryQueue.filter(x=>x.status==="error").length} errors. Authenticated batches process up to three jobs; results remain unverified until reviewed. The scheduled runner is paused after Firecrawl returned HTTP 402 (insufficient credits) and Gemini returned HTTP 429 (quota exceeded). Retry state is preserved; resume after provider quota is restored.</p><div className="mt-3 max-h-52 overflow-auto"><table className="w-full text-left text-xs"><thead className="text-white/40"><tr><th className="p-2">State / FCT</th><th className="p-2">Category</th><th className="p-2">Status</th></tr></thead><tbody>{discoveryQueue.slice(0,60).map((x,i)=><tr key={x.state+"-"+x.business_category+"-"+i} className="border-t border-white/10"><td className="p-2">{x.state}</td><td className="p-2">{String(x.business_category).replaceAll("_"," ")}</td><td className="p-2">{x.status}</td></tr>)}</tbody></table></div></section>
    {hits.length>0&&<section className="rounded-2xl border border-amber-200/20 p-4"><h2 className="mb-3 font-semibold">Firecrawl candidates · {hits.length}</h2><div className="space-y-2">{hits.map(h=><article key={h.url} className="flex flex-col justify-between gap-3 rounded-xl border border-white/10 p-3 sm:flex-row"><div className="min-w-0"><a href={h.url} target="_blank" rel="noreferrer" className="text-sm text-amber-100 underline">{h.title}</a><p className="break-all text-[10px] text-white/40">{h.url}</p><p className="mt-1 text-xs text-white/55">{h.description}</p></div><button onClick={()=>void importHit(h)} disabled={!!busy} className="rounded-lg border border-amber-200/25 px-3 py-2 text-xs">Import prospect</button></article>)}</div></section>}
    <section className="rounded-2xl border border-white/10 p-4"><div className="flex flex-col gap-3 md:flex-row"><input value={q} onChange={e=>setQ(e.target.value)} placeholder="Search business, category, contact, location…" className="flex-1 rounded-xl border border-white/10 bg-black/20 px-3 py-2 text-sm"/><select value={filter} onChange={e=>setFilter(e.target.value)} className="rounded-xl border border-white/10 bg-[#101114] px-3 py-2 text-sm"><option value="all">All records</option>{["discovered","public_source_checked","contact_verified","business_verified","prospect","contacted","onboarding","contracted","active","needs_review"].map(x=><option key={x} value={x}>{x}</option>)}</select></div>
    <div className="mt-4 overflow-x-auto"><table className="w-full min-w-[1050px] text-left text-xs"><thead className="text-[10px] uppercase text-white/40"><tr>{["Business","Location","Email / phone / WhatsApp","Social / booking","Verification","Partnership","Ingest","Actions"].map(x=><th key={x} className="p-2">{x}</th>)}</tr></thead><tbody>{visible.map(r=><tr key={r.id} className="border-t border-white/10 align-top"><td className="p-2"><b>{r.business_name}</b><div className="mt-1 text-[10px] text-white/40">{r.business_type}</div><a href={r.website_url||r.source_url} target="_blank" rel="noreferrer" className="break-all text-[10px] text-amber-100 underline">{r.website_url||r.source_url}<ExternalLink size={10} className="inline"/></a>{r.google_business_url&&<a href={r.google_business_url} target="_blank" rel="noreferrer" className="block text-[10px] text-emerald-200 underline">Google Business / Maps</a>}</td><td className="p-2">{[r.city,r.state,r.country].filter(Boolean).join(", ")||"Unknown"}<div className="mt-1 text-white/45">{r.address||"Address not recorded"}</div><div className="text-white/35">Postcode: {r.postcode||"not found"}</div></td><td className="p-2">{r.email||"Email not found"}<div className="mt-1">{r.phone||"Phone not found"}</div><div className="mt-1">{r.whatsapp||"WhatsApp not confirmed"}</div></td><td className="p-2">{Object.entries(r.social_links||{}).map(([k,v])=><a key={k} href={String(v)} target="_blank" rel="noreferrer" className="mr-2 text-amber-100 underline">{k}</a>)}{r.booking_url&&<a href={r.booking_url} target="_blank" rel="noreferrer" className="block text-amber-100 underline">Booking/contact</a>}</td><td className="p-2"><select value={r.verification_status} onChange={e=>void setStatus(r,"verification_status",e.target.value)} className="rounded border border-white/10 bg-[#101114] p-1">{["discovered","public_source_checked","contact_verified","business_verified","rejected"].map(x=><option key={x}>{x}</option>)}</select></td><td className="p-2"><select value={r.partnership_status} onChange={e=>void setStatus(r,"partnership_status",e.target.value)} className="rounded border border-white/10 bg-[#101114] p-1">{["prospect","contacted","onboarding","contracted","active","paused","rejected"].map(x=><option key={x}>{x}</option>)}</select></td><td className="p-2"><select value={r.ingest_status} onChange={e=>void setStatus(r,"ingest_status",e.target.value)} className="rounded border border-white/10 bg-[#101114] p-1">{["queued","enriched","needs_review","approved","published","failed"].map(x=><option key={x}>{x}</option>)}</select></td><td className="p-2"><button onClick={()=>void enrich(r)} disabled={!!busy} className="inline-flex items-center gap-1 rounded-lg border border-amber-200/20 px-2 py-1.5 text-[10px]"><Sparkles size={11}/>{busy==="enrich"?"Scraping…":"Enrich metadata"}</button></td></tr>)}</tbody></table></div><p className="mt-3 text-[10px] text-white/35">Scraped contact values are candidates and must be reviewed. Phone numbers are not assumed to be WhatsApp. Do not bulk-message businesses without lawful basis and opt-out controls.</p></section>
  </div></main>;
}
function Gate({title,body}:{title:string;body:string}){return <main className="flex min-h-screen items-center justify-center bg-[#08090b] px-5 text-white"><section className="max-w-lg rounded-3xl border border-amber-200/20 p-7"><ShieldCheck className="mb-3 text-amber-200"/><h1 className="text-2xl font-semibold">{title}</h1><p className="mt-3 text-sm text-white/55">{body}</p><a href="/ceo-growth" className="mt-5 inline-block underline">Return to CEO dashboard</a></section></main>;}
