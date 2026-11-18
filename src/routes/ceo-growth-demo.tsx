import { createFileRoute } from "@tanstack/react-router";
import { Activity, AlertTriangle, CheckCircle2, Film, ShieldCheck, Sparkles, UploadCloud, Users, XCircle } from "lucide-react";
import { useState } from "react";
import { AccessGate } from "@/components/AccessGate";
import { CEOAccessMFA } from "@/components/CEOAccessMFA";
import { useAuth } from "@/lib/auth-context";

export const Route = createFileRoute("/ceo-growth-demo")({ component: DemoRoute });

type Tab = "overview" | "pipeline" | "review" | "publishing" | "safety";
type ReviewState = "pending" | "approved" | "rejected";

function DemoRoute() {
  return <AccessGate><DemoGate /></AccessGate>;
}

function DemoGate() {
  const { isSuperAdmin, twoFactorVerified } = useAuth();
  if (!isSuperAdmin) return <main className="min-h-dvh bg-background p-6 text-foreground"><section className="mx-auto max-w-xl rounded-3xl border border-gold/30 bg-card p-6"><ShieldCheck className="mb-3 text-gold" /><h1 className="text-2xl font-semibold">Privileged demo</h1><p className="mt-2 text-sm text-muted-foreground">This dashboard preview is restricted to the ResoFit super-admin account.</p></section></main>;
  if (!twoFactorVerified) return <CEOAccessMFA />;
  return <DashboardDemo />;
}

const tabs: { id: Tab; label: string }[] = [
  { id: "overview", label: "Overview" }, { id: "pipeline", label: "Pipeline" },
  { id: "review", label: "Review" }, { id: "publishing", label: "Publishing" }, { id: "safety", label: "Safety" },
];

function DashboardDemo() {
  const [tab, setTab] = useState<Tab>("overview");
  const [review, setReview] = useState<ReviewState>("pending");
  const [refreshTime] = useState(() => new Date().toLocaleString("en-NG", { dateStyle: "medium", timeStyle: "short" }));

  return (
    <main className="min-h-dvh bg-background px-3 py-5 text-foreground sm:px-6">
      <div className="mx-auto max-w-7xl space-y-5">
        <header className="rounded-3xl border border-gold/30 bg-card/90 p-5 shadow-2xl sm:p-7">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div><p className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[.28em] text-gold"><Activity size={14}/> ResoFit · CEO Growth Command</p><h1 className="mt-2 font-display text-3xl font-semibold sm:text-4xl">BIGO Media Operations</h1><p className="mt-2 max-w-2xl text-sm text-muted-foreground">Capture → enrich → review → distribute → measure. A controlled preview of the operating dashboard.</p></div>
            <span className="rounded-full border border-amber-400/40 bg-amber-400/10 px-3 py-2 text-[10px] font-black uppercase tracking-[.2em] text-amber-300">Demo mode · sample data</span>
          </div>
          <nav className="mt-6 flex gap-2 overflow-x-auto pb-1">{tabs.map(item => <button key={item.id} onClick={() => setTab(item.id)} className={`shrink-0 rounded-full px-4 py-2 text-[10px] font-bold uppercase tracking-wider transition ${tab === item.id ? "bg-gold text-black" : "border border-border bg-background/50 text-muted-foreground hover:border-gold"}`}>{item.label}</button>)}</nav>
        </header>

        <div className="rounded-2xl border border-amber-400/30 bg-amber-400/5 px-4 py-3 text-xs leading-5 text-amber-100"><AlertTriangle size={14} className="mr-2 inline"/>All figures and interactions on this route are demonstration data. No capture, approval, upload, Telegram message, publish action, or production record is created here.</div>

        {tab === "overview" && <>
          <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <Metric label="Latest probe · hosts" value="84" note="Historical run #548" />
            <Metric label="Latest probe · captures" value="0" note="84 attempts failed" danger />
            <Metric label="Historical archive sample" value="1" note="Dropbox read-back verified" />
            <Metric label="Live publishing" value="UNVERIFIED" note="No fresh receipt" />
          </section>
          <section className="grid gap-4 lg:grid-cols-[1.2fr_.8fr]">
            <Panel title="Operational flow" subtitle="Evidence status by stage">
              <Stage name="BIGO discovery & capture" status="CURRENT FAILURE" detail="Latest recorded run: 0 captures from 84 hosts." tone="red"/>
              <Stage name="Vercel Blob media path" status="CONFIGURED" detail="Workflow configuration exists; current write/readback not proven."/>
              <Stage name="Dropbox archive" status="HISTORICAL VERIFIED" detail="Historical sample has archive metadata and read-back evidence." tone="green"/>
              <Stage name="Gemini enrichment" status="EXECUTION UNPROVEN" detail="Enricher source exists; fresh output not demonstrated."/>
              <Stage name="Telegram approval" status="NOT DEMONSTRATED" detail="No approval/rejection receipt verified." tone="amber"/>
              <Stage name="Social distribution" status="NOT VERIFIED" detail="No current provider publication receipt." tone="amber"/>
            </Panel>
            <Panel title="Evidence ledger" subtitle="Last audit snapshot">
              <div className="space-y-3 text-sm"><Info label="Repository" value="EliteFitness101/chatb2k-f9d8a04d"/><Info label="Latest run" value="#548 · 44297830730"/><Info label="Restore commit" value="8ec5fd1"/><Info label="Dashboard source" value="EliteFitness101/reso-dash"/><Info label="Historical sample host" value="1125713592"/><Info label="Snapshot" value={refreshTime}/></div>
              <a className="mt-5 inline-flex text-xs font-semibold text-gold underline" href="https://github.com/EliteFitness101/chatb2k-f9d8a04d/actions/runs/44297830730" target="_blank" rel="noreferrer">Open latest capture run ↗</a>
            </Panel>
          </section>
        </>}

        {tab === "pipeline" && <section className="grid gap-4 lg:grid-cols-2">
          <Panel title="Capture & storage" subtitle="Architecture checkpoints">
            <Stage name="Scheduled GitHub Actions" status="CONFIGURED" detail="Five-minute schedule; parallel host processing."/>
            <Stage name="BIGO resolver" status="CURRENT FAILURE" detail="Current tokenized resolver returned invalid response; no HLS manifest found." tone="red"/>
            <Stage name="Vercel Blob" status="CONFIGURED" detail="Expected primary highlight path: buffer/assets/bigo_highlights/."/>
            <Stage name="Dropbox + Drive archive" status="HISTORICAL EVIDENCE" detail="Historical archived sample; not a fresh capture." tone="green"/>
            <Stage name="Cloudflare R2 delivery" status="NOT CURRENTLY PROVEN" detail="Do not infer a current R2 object from archive history." tone="amber"/>
          </Panel>
          <Panel title="Latest probe result" subtitle="Run #548 · 44297830730">
            <div className="grid grid-cols-2 gap-3"><Mini label="Hosts processed" value="84"/><Mini label="Capture successes" value="0"/><Mini label="Capture failures" value="84"/><Mini label="Enrichment" value="Skipped"/></div>
            <p className="mt-4 rounded-xl border border-red-500/30 bg-red-500/5 p-3 text-xs leading-5 text-red-200">Current failure is in source resolution/capture. Downstream enrichment and publishing are not being counted as successful.</p>
          </Panel>
        </section>}

        {tab === "review" && <section className="grid gap-4 lg:grid-cols-[1fr_.8fr]">
          <Panel title="Human approval queue" subtitle="Interactive UI demonstration · local state only">
            <div className="rounded-2xl border border-border bg-background/40 p-4">
              <div className="flex items-center justify-between gap-2"><span className="text-[10px] font-bold uppercase tracking-widest text-gold">Sample asset · BIGO highlight</span><span className="rounded-full border border-amber-400/30 px-2 py-1 text-[9px] uppercase text-amber-200">{review}</span></div>
              <div className="mt-4 flex aspect-video items-center justify-center rounded-xl border border-dashed border-border bg-black/40"><div className="text-center text-muted-foreground"><Film size={28} className="mx-auto mb-2"/><p className="text-xs">Sample preview placeholder</p><p className="mt-1 text-[10px]">No playable production media attached</p></div></div>
              <p className="mt-3 text-sm font-semibold">Sample clip · host 1125713592</p><p className="mt-1 text-xs text-muted-foreground">Illustrative review item; not a new capture.</p>
              <div className="mt-4 flex flex-wrap gap-2"><button onClick={() => setReview("approved")} className="inline-flex items-center gap-2 rounded-xl bg-emerald-500/15 px-3 py-2 text-xs font-bold text-emerald-200"><CheckCircle2 size={14}/> Approve demo</button><button onClick={() => setReview("rejected")} className="inline-flex items-center gap-2 rounded-xl bg-red-500/15 px-3 py-2 text-xs font-bold text-red-200"><XCircle size={14}/> Reject demo</button><button onClick={() => setReview("pending")} className="rounded-xl border border-border px-3 py-2 text-xs">Reset</button></div>
            </div>
          </Panel>
          <Panel title="Approval contract" subtitle="What production must prove">
            <Stage name="Telegram delivery" status="UNVERIFIED" detail="Bot message + asset link receipt required." tone="amber"/>
            <Stage name="Approve / reject callback" status="UNVERIFIED" detail="Signed callback tied to asset ID and reviewer." tone="amber"/>
            <Stage name="Audit trail" status="UNVERIFIED" detail="Persist reviewer, decision, timestamp and reason." tone="amber"/>
            <Stage name="Publish gate" status="UNVERIFIED" detail="Only approved, rights-cleared, QA-passed assets may enqueue." tone="amber"/>
          </Panel>
        </section>}

        {tab === "publishing" && <Panel title="Distribution readiness" subtitle="A queued item is not a published item">
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3"><Channel name="TikTok" status="NOT VERIFIED"/><Channel name="Instagram" status="NOT VERIFIED"/><Channel name="Facebook" status="NOT VERIFIED"/><Channel name="YouTube" status="NOT VERIFIED"/><Channel name="Google Business" status="NOT VERIFIED"/><Channel name="Telegram" status="HISTORICAL PUBLISH LOGS"/></div>
          <p className="mt-4 text-xs leading-5 text-muted-foreground">The inspected publisher source has adapters for TikTok, YouTube, Google Business, LinkedIn and Pinterest. This source inspection does not establish provider connectivity or successful live publication. Instagram/Facebook support was not evidenced in that inspected adapter.</p>
        </Panel>}

        {tab === "safety" && <section className="grid gap-4 lg:grid-cols-2">
          <Panel title="Safety & quality gates" subtitle="Source inspection vs runtime proof">
            <Stage name="Content policy checks" status="SOURCE PRESENT" detail="Enricher includes prohibited-content and health-claim checks."/>
            <Stage name="Media QA" status="SOURCE PRESENT" detail="Checks container, fps, aspect ratio, duration, codec, URL and cover."/>
            <Stage name="Duplicate detection" status="NOT VERIFIED" detail="No end-to-end duplicate test result was observed." tone="amber"/>
            <Stage name="Rights & authorization" status="REQUIRED GATE" detail="Historical rights-cleared assets do not clear every new asset." tone="amber"/>
            <Stage name="Platform policy coverage" status="NOT VERIFIED" detail="Must be tested per target platform." tone="amber"/>
          </Panel>
          <Panel title="Acceptance evidence" subtitle="Required before production sign-off">
            {["Fresh capture with source host + run ID","Blob upload and object read-back","Dropbox archive + metadata checksum","AI transcript, edit and subtitle artifacts","Telegram approval and rejection receipts","Platform-specific publish receipts","Duplicate, rights and safety test results","Dashboard metrics reconciled to source records"].map(x => <div key={x} className="flex items-start gap-2 border-b border-border/60 py-3 text-xs"><span className="mt-0.5 text-amber-300">○</span><span>{x}</span></div>)}
          </Panel>
        </section>}

        <footer className="flex flex-col gap-1 border-t border-border pt-4 text-[9px] font-mono uppercase tracking-wider text-muted-foreground sm:flex-row sm:justify-between"><span>Reso-Dash · CEO Growth Command · Demo route</span><span>Live data connection: disabled on this preview</span></footer>
      </div>
    </main>
  );
}

function Metric({ label, value, note, danger = false }: { label: string; value: string; note: string; danger?: boolean }) {
  return <article className={`rounded-2xl border p-4 ${danger ? "border-red-500/30 bg-red-500/5" : "border-border bg-card/70"}`}><p className="text-[9px] font-bold uppercase tracking-[.2em] text-muted-foreground">{label}</p><p className={`mt-3 font-display text-2xl font-semibold ${danger ? "text-red-300" : "text-foreground"}`}>{value}</p><p className="mt-1 text-[10px] text-muted-foreground">{note}</p></article>;
}
function Panel({ title, subtitle, children }: { title: string; subtitle: string; children: React.ReactNode }) {
  return <section className="rounded-3xl border border-border bg-card/70 p-5"><div className="mb-4"><h2 className="font-display text-lg font-semibold">{title}</h2><p className="mt-1 text-[10px] uppercase tracking-wider text-muted-foreground">{subtitle}</p></div><div className="space-y-3">{children}</div></section>;
}
function Stage({ name, status, detail, tone = "neutral" }: { name: string; status: string; detail: string; tone?: "neutral" | "red" | "green" | "amber" }) {
  const cls = tone === "red" ? "text-red-300" : tone === "green" ? "text-emerald-300" : tone === "amber" ? "text-amber-200" : "text-gold";
  return <div className="flex flex-col gap-1 rounded-xl border border-border/70 bg-background/30 p-3 sm:flex-row sm:items-start sm:justify-between"><div><p className="text-xs font-semibold">{name}</p><p className="mt-1 text-[10px] leading-5 text-muted-foreground">{detail}</p></div><span className={`shrink-0 text-[9px] font-black uppercase tracking-wider ${cls}`}>{status}</span></div>;
}
function Info({ label, value }: { label: string; value: string }) {
  return <div className="flex justify-between gap-3 border-b border-border/60 pb-2 text-xs"><span className="text-muted-foreground">{label}</span><span className="text-right font-mono text-[10px]">{value}</span></div>;
}
function Mini({ label, value }: { label: string; value: string }) {
  return <div className="rounded-xl border border-border bg-background/40 p-3"><p className="text-[9px] uppercase tracking-widest text-muted-foreground">{label}</p><p className="mt-1 font-mono text-xl font-semibold">{value}</p></div>;
}
function Channel({ name, status }: { name: string; status: string }) {
  return <div className="rounded-xl border border-border bg-background/40 p-4"><div className="flex items-center gap-2 text-gold"><UploadCloud size={15}/><span className="text-xs font-semibold">{name}</span></div><p className="mt-3 text-[9px] font-bold uppercase tracking-widest text-amber-200">{status}</p></div>;
}
