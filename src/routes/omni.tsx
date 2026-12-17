import { useCallback, useEffect, useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import {
  Activity, AlertTriangle, ArrowDownToLine, Bot, CheckCircle2, CircleHelp,
  Command, Database, ExternalLink, GitBranch, LayoutDashboard,
  LockKeyhole, Network, Plug, RefreshCw, ShieldCheck, ShoppingBag, Workflow,
  XCircle,
} from "lucide-react";
import { useAuth } from "@/lib/auth-context";
import { supabase } from "@/lib/supabase-browser";

export const Route = createFileRoute("/omni")({ component: OmniDashboard });

type ActionState = { loading: boolean; error: string | null; data: any | null };
type ActionName = "health" | "status" | "inventory" | "integration_health" | "media_routes" | "secret_inventory";
const ACTIONS: ActionName[] = ["health", "status", "inventory", "integration_health", "media_routes", "secret_inventory"];
const EMPTY: Record<ActionName, ActionState> = Object.fromEntries(
  ACTIONS.map((name) => [name, { loading: false, error: null, data: null }]),
) as Record<ActionName, ActionState>;

const panels = [
  { id: "overview", label: "Overview", icon: LayoutDashboard },
  { id: "agents", label: "Agents", icon: Bot },
  { id: "connectors", label: "Connectors", icon: Plug },
  { id: "workflows", label: "Workflows", icon: Workflow },
  { id: "commerce", label: "Commerce", icon: ShoppingBag },
  { id: "governance", label: "Governance", icon: ShieldCheck },
] as const;

type Panel = (typeof panels)[number]["id"];

function OmniDashboard() {
  const { user, loading: authLoading, isAdmin, isSuperAdmin, signInWithMagicLink } = useAuth();
  const [panel, setPanel] = useState<Panel>("overview");
  const [actions, setActions] = useState(EMPTY);
  const [refreshing, setRefreshing] = useState(false);
  const [updatedAt, setUpdatedAt] = useState<string | null>(null);

  const email = user?.email?.trim().toLowerCase() ?? "";
  const authorized = Boolean(user && (
    isAdmin || isSuperAdmin ||
    email === "ceo@resofit.fit" ||
    email === "resonancefitnesswork@gmail.com"
  ));

  const refresh = useCallback(async () => {
    if (!supabase || !authorized || refreshing) return;
    setRefreshing(true);
    setActions((current) => Object.fromEntries(
      ACTIONS.map((name) => [name, { ...current[name], loading: true, error: null }]),
    ) as Record<ActionName, ActionState>);

    const results = await Promise.all(ACTIONS.map(async (action) => {
      try {
        const { data, error } = await supabase.functions.invoke(
          "chatb2k-omnidimensional-control-plane",
          { body: { action } },
        );
        if (error) throw new Error(error.message || "Request failed");
        if (!data?.ok) throw new Error(data?.error || "Control plane rejected the request");
        return [action, { loading: false, error: null, data }] as const;
      } catch (error) {
        return [action, {
          loading: false,
          error: error instanceof Error ? error.message : "Request failed",
          data: null,
        }] as const;
      }
    }));

    setActions((current) => ({ ...current, ...Object.fromEntries(results) }) as Record<ActionName, ActionState>);
    setUpdatedAt(new Date().toISOString());
    setRefreshing(false);
  }, [authorized, refreshing]);

  useEffect(() => {
    if (!authLoading && authorized && supabase && !updatedAt && !refreshing) void refresh();
  }, [authLoading, authorized, refresh, refreshing, updatedAt]);

  const status = actions.status.data;
  const inventory = actions.inventory.data;
  const dbInventory = inventory?.db_inventory ?? status;
  const agents = status?.agents ?? dbInventory?.agents ?? [];
  const routes = status?.routes ?? dbInventory?.routes ?? [];
  const health = actions.integration_health.data;
  const secrets = actions.secret_inventory.data?.references ?? [];
  const functions = inventory?.deployed_inventory?.functions ?? [];
  const commerceFunctions = functions.filter((item: any) => /commerce|recommend|checkout|product/i.test(String(item.slug)));
  const queueByPlatform = status?.publishing?.queue_by_platform ?? {};
  const attemptsByProvider = status?.publishing?.attempts_by_provider ?? {};
  const globalControl = status?.global_control ?? dbInventory?.global_control;

  const counts = useMemo(() => ({
    sources: status?.inventory?.registered_sources ?? dbInventory?.inventory?.registered_sources ?? null,
    routes: status?.inventory?.provider_routes ?? dbInventory?.inventory?.provider_routes ?? null,
    agents: status?.inventory?.registered_agents ?? dbInventory?.inventory?.registered_agents ?? agents.length,
    functions: inventory?.deployed_inventory?.count ?? null,
    healthySources: status?.inventory?.source_runtime_ok ?? null,
  }), [status, dbInventory, agents.length, inventory]);

  if (authLoading) return <LoadingScreen label="Verifying your ChatB2K administrator session…" />;
  if (!authorized) return <AccessDenied email={email} signedIn={Boolean(user)} signInWithMagicLink={signInWithMagicLink} />;
  if (!supabase) return <ErrorScreen message="Supabase browser configuration is missing. No control-plane request was sent." />;

  return (
    <main className="min-h-dvh bg-[#090909] text-[#f5f0e6]">
      <div className="mx-auto max-w-7xl px-4 pb-16 pt-5 sm:px-6 lg:px-8">
        <header className="flex flex-wrap items-center justify-between gap-4 border-b border-[#b99a5b]/20 pb-5">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl border border-[#b99a5b]/40 bg-[#b99a5b]/10 text-[#d8bd82]">
              <Command size={22} />
            </div>
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-[0.28em] text-[#c5a96b]">ChatB2K · System Intelligence</p>
              <h1 className="mt-1 text-xl font-semibold tracking-tight sm:text-2xl">Omni Orchestrator</h1>
              <p className="mt-1 text-xs text-white/45">Unified operations · Agent routing · Connector health</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <div className="hidden text-right sm:block">
              <p className="text-[10px] uppercase tracking-widest text-white/35">Session</p>
              <p className="max-w-[220px] truncate text-xs text-white/70">{email}</p>
            </div>
            <button onClick={() => void refresh()} disabled={refreshing} className="inline-flex items-center gap-2 rounded-xl border border-[#b99a5b]/40 bg-[#b99a5b]/10 px-4 py-2.5 text-xs font-semibold text-[#e5cf9d] transition hover:bg-[#b99a5b]/20 disabled:opacity-50">
              <RefreshCw size={14} className={refreshing ? "animate-spin" : ""} />
              {refreshing ? "Refreshing…" : "Refresh live data"}
            </button>
          </div>
        </header>

        <div className="mt-5 flex gap-2 overflow-x-auto pb-2">
          {panels.map(({ id, label, icon: Icon }) => (
            <button key={id} onClick={() => setPanel(id)} className={`inline-flex shrink-0 items-center gap-2 rounded-xl border px-3.5 py-2.5 text-xs font-medium transition ${panel === id ? "border-[#c7a96b]/60 bg-[#c7a96b]/15 text-[#f0dba9]" : "border-white/10 bg-white/[0.03] text-white/55 hover:border-white/20 hover:text-white"}`}>
              <Icon size={14} />{label}
            </button>
          ))}
        </div>

        {updatedAt && <p className="mt-2 text-[10px] text-white/35">Last refresh: {new Date(updatedAt).toLocaleString()} · Observation mode · audit snapshots persisted</p>}
        {Object.values(actions).some((item) => item.error) && (
          <div role="status" className="mt-4 flex items-start gap-2 rounded-xl border border-amber-400/25 bg-amber-400/5 p-3 text-xs text-amber-100/80">
            <AlertTriangle size={15} className="mt-0.5 shrink-0" />
            Some control-plane probes failed. Failed modules remain visibly marked; no success is inferred.
          </div>
        )}

        {panel === "overview" && <Overview counts={counts} actions={actions} globalControl={globalControl} agents={agents} />}
        {panel === "agents" && <AgentsPanel agents={agents} state={actions.status} />}
        {panel === "connectors" && <ConnectorsPanel routes={routes} health={health} state={actions.integration_health} />}
        {panel === "workflows" && <WorkflowsPanel queues={queueByPlatform} attempts={attemptsByProvider} state={actions.status} />}
        {panel === "commerce" && <CommercePanel routes={routes} functions={commerceFunctions} state={actions.inventory} />}
        {panel === "governance" && <GovernancePanel control={globalControl} secrets={secrets} state={actions.secret_inventory} />}
        
        <footer className="mt-10 border-t border-white/10 pt-4 text-[10px] leading-5 text-white/35">
          ChatB2K Omni is operating in observation mode. This dashboard does not publish media, initiate payments, modify provider routes, alter credentials, or change the global kill switch. Provider reachability is not end-to-end execution proof.
          <div className="mt-1 flex flex-wrap gap-3">
            <a href="https://github.com/EliteFitness101/chatb2k-f9d8a04d" target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-[#c7a96b] hover:underline">Orchestration repository <ExternalLink size={10} /></a>
            <a href="https://supabase.com/dashboard/project/vbqjvmnhdtdhmeeudqnn/functions" target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-[#c7a96b] hover:underline">Production functions <ExternalLink size={10} /></a>
          </div>
        </footer>
      </div>
    </main>
  );
}

function Overview({ counts, actions, globalControl, agents }: any) {
  const cards = [
    { label: "Registered agents", value: counts.agents, icon: Bot },
    { label: "Provider routes", value: counts.routes, icon: Network },
    { label: "Registered sources", value: counts.sources, icon: Database },
    { label: "Deployed functions", value: counts.functions, icon: GitBranch },
  ];
  return (
    <section className="mt-6 space-y-5">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {cards.map(({ label, value, icon: Icon }) => <Metric key={label} label={label} value={value} icon={Icon} />)}
      </div>
      <div className="grid gap-4 lg:grid-cols-[1.2fr_0.8fr]">
        <div className="rounded-2xl border border-white/10 bg-white/[0.035] p-4 sm:p-5">
          <SectionTitle icon={Activity} title="Control plane health" subtitle="Live authenticated production probes" />
          <div className="mt-4 grid gap-2 sm:grid-cols-2">
            {ACTIONS.map((name) => <ProbeRow key={name} label={name.replaceAll("_", " ")} state={actions[name]} />)}
          </div>
        </div>
        <div className="rounded-2xl border border-white/10 bg-white/[0.035] p-4 sm:p-5">
          <SectionTitle icon={ShieldCheck} title="Global governance" subtitle="Observed canonical control-plane state" />
          <div className="mt-4 rounded-xl border border-white/10 bg-black/20 p-4">
            <p className="text-[10px] uppercase tracking-widest text-white/40">Global kill switch</p>
            <div className="mt-2 flex items-center gap-2">
              {globalControl?.kill_switch_enabled === true ? <XCircle className="text-red-300" size={18} /> : globalControl?.kill_switch_enabled === false ? <CheckCircle2 className="text-emerald-300" size={18} /> : <CircleHelp className="text-amber-200" size={18} />}
              <strong className="text-sm">{globalControl?.kill_switch_enabled === true ? "Enabled" : globalControl?.kill_switch_enabled === false ? "Disabled" : "Unknown"}</strong>
            </div>
            <p className="mt-2 text-xs leading-5 text-white/45">{globalControl?.kill_switch_reason || "No active reason recorded."}</p>
          </div>
          <div className="mt-3 flex items-center justify-between text-xs text-white/55"><span>Agents reporting</span><strong className="text-white">{agents.length}</strong></div>
          <div className="mt-2 text-[10px] leading-5 text-white/35">No control mutation is exposed here. CEO-root actions remain outside this dashboard.</div>
        </div>
      </div>
      <div className="rounded-2xl border border-[#b99a5b]/20 bg-[#b99a5b]/[0.045] p-4">
        <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#d4b979]">Evidence discipline</p>
        <p className="mt-2 text-sm leading-6 text-white/65">Registered, configured, deployed, reachable, integrated and executing are separate states. Each panel displays provider evidence or an explicit unknown/error state; registry presence is never presented as successful execution.</p>
      </div>
    </section>
  );
}

function AgentsPanel({ agents, state }: any) {
  return <section className="mt-6 rounded-2xl border border-white/10 bg-white/[0.035] p-4 sm:p-5">
    <SectionTitle icon={Bot} title="Agent registry" subtitle="Production records returned by the Omni control plane" />
    <PanelError state={state} />
    {agents.length ? <div className="mt-4 space-y-2">{agents.map((agent: any) => <div key={agent.agent_id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-black/20 p-3">
      <div><p className="text-sm font-semibold">{agent.name || agent.agent_id}</p><p className="mt-1 text-[10px] text-white/40">{agent.agent_id} · {agent.domain || "domain not set"}</p></div>
      <div className="flex items-center gap-2"><StatePill value={agent.status || "unknown"} /><StatePill value={agent.health_status || "not recorded"} /></div>
    </div>)}</div> : <EmptyState text="No agent records returned, or the inventory request has not completed." />}
  </section>;
}

function ConnectorsPanel({ routes, health, state }: any) {
  return <section className="mt-6 space-y-4">
    <div className="rounded-2xl border border-white/10 bg-white/[0.035] p-4 sm:p-5">
      <SectionTitle icon={Plug} title="Provider routes" subtitle="Configured connector registry; enabled/approved flags are shown separately" />
      <PanelError state={state} />
      {routes.length ? <div className="mt-4 grid gap-2 md:grid-cols-2">{routes.map((route: any) => <div key={route.route_id} className="rounded-xl border border-white/10 bg-black/20 p-3">
        <div className="flex items-start justify-between gap-2"><div><p className="text-sm font-semibold">{route.provider}</p><p className="mt-1 text-[10px] text-white/40">{route.route_id} · {route.service_type}</p></div><StatePill value={route.status || "unknown"} /></div>
        <div className="mt-3 flex flex-wrap gap-2"><StatePill value={route.enabled ? "enabled" : "disabled"} /><StatePill value={route.approved ? "approved" : "not approved"} /><StatePill value={route.health_status || "health not recorded"} /></div>
      </div>)}</div> : <EmptyState text="No provider routes returned." />}
    </div>
    <div className="rounded-2xl border border-white/10 bg-white/[0.035] p-4 sm:p-5">
      <SectionTitle icon={Activity} title="Endpoint reachability" subtitle="HTTP probes only; no credential or object-level verification implied" />
      {health?.sites?.length ? <div className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">{health.sites.map((site: any) => <div key={site.label} className="rounded-xl border border-white/10 bg-black/20 p-3"><div className="flex items-center justify-between gap-2"><p className="text-xs font-semibold">{site.label.replaceAll("_", " ")}</p><StatePill value={site.reachable ? (site.ok ? "reachable" : "http error") : "unreachable"} /></div><p className="mt-2 text-[10px] text-white/40">HTTP {site.http_status ?? "—"} · {site.latency_ms ?? "—"} ms</p></div>)}</div> : <EmptyState text="Reachability probes not yet available." />}
      {health?.media_router && <div className="mt-3 rounded-xl border border-white/10 bg-black/20 p-3"><div className="flex items-center justify-between"><p className="text-xs font-semibold">Media control plane</p><StatePill value={health.media_router.reachable && health.media_router.ok ? "reachable" : "not verified"} /></div><p className="mt-2 text-[10px] text-white/40">HTTP {health.media_router.http_status ?? "—"} · {health.media_router.latency_ms ?? "—"} ms</p></div>}
    </div>
  </section>;
}

function WorkflowsPanel({ queues, attempts, state }: any) {
  return <section className="mt-6 grid gap-4 lg:grid-cols-2">
    <div className="rounded-2xl border border-white/10 bg-white/[0.035] p-4 sm:p-5"><SectionTitle icon={Workflow} title="Content queue" subtitle="Seven-day persisted queue counts by platform and status" /><PanelError state={state} /><DataGroups value={queues} /></div>
    <div className="rounded-2xl border border-white/10 bg-white/[0.035] p-4 sm:p-5"><SectionTitle icon={ArrowDownToLine} title="Publish attempts" subtitle="Seven-day provider attempt counts by status" /><PanelError state={state} /><DataGroups value={attempts} /></div>
  </section>;
}

function CommercePanel({ routes, functions, state }: any) {
  const commerceRoutes = routes.filter((route: any) => /commerce|product|checkout|payment|store/i.test(String(route.service_type) + " " + String(route.route_id)));
  return <section className="mt-6 space-y-4">
    <div className="rounded-2xl border border-white/10 bg-white/[0.035] p-4 sm:p-5"><SectionTitle icon={ShoppingBag} title="Commerce intelligence" subtitle="Existing commerce endpoints and provider route registrations" /><PanelError state={state} />
      <p className="mt-3 text-xs leading-5 text-white/45">This panel reports registrations only. Product matching, live inventory, destination URLs and checkout completion must be independently verified before being presented as bookable or purchasable.</p>
      <div className="mt-4 space-y-2">{functions.length ? functions.map((fn: any) => <div key={fn.slug} className="flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-black/20 p-3"><div><p className="text-sm font-medium">{fn.slug}</p><p className="mt-1 text-[10px] text-white/40">Version {fn.version ?? "—"} · {fn.endpoint}</p></div><StatePill value={fn.status || "registered"} /></div>) : <EmptyState text="No commerce function inventory was returned. Management API availability may be limited." />}</div>
    </div>
    <div className="rounded-2xl border border-white/10 bg-white/[0.035] p-4 sm:p-5"><h3 className="text-sm font-semibold">Commerce-related provider routes</h3>{commerceRoutes.length ? <div className="mt-3 space-y-2">{commerceRoutes.map((route: any) => <div key={route.route_id} className="flex items-center justify-between rounded-xl border border-white/10 bg-black/20 p-3"><span className="text-xs">{route.provider} · {route.service_type}</span><StatePill value={route.status || "unknown"} /></div>)}</div> : <EmptyState text="No commerce-specific provider route matched the current registry response." />}</div>
  </section>;
}

function GovernancePanel({ control, secrets, state }: any) {
  return <section className="mt-6 space-y-4">
    <div className="rounded-2xl border border-white/10 bg-white/[0.035] p-4 sm:p-5"><SectionTitle icon={LockKeyhole} title="Governance & secret references" subtitle="Names and presence only; secret values are never returned" /><PanelError state={state} />
      <div className="mt-4 rounded-xl border border-white/10 bg-black/20 p-3"><p className="text-[10px] uppercase tracking-widest text-white/40">Global kill switch</p><div className="mt-2 flex items-center gap-2"><StatePill value={control?.kill_switch_enabled === true ? "enabled" : control?.kill_switch_enabled === false ? "disabled" : "unknown"} /></div><p className="mt-2 text-xs text-white/50">{control?.kill_switch_reason || "No active reason recorded."}</p><p className="mt-2 text-[10px] text-white/30">Read-only. Changes require the separate CEO-root control path.</p></div>
      {secrets.length ? <div className="mt-4 grid gap-2 sm:grid-cols-2">{secrets.map((item: any) => <div key={item.variable_name} className="flex items-center justify-between gap-2 rounded-lg border border-white/10 bg-black/20 px-3 py-2"><span className="break-all text-[10px] text-white/65">{item.variable_name}</span><StatePill value={item.present_in_this_function_runtime ? "present" : "missing"} /></div>)}</div> : <EmptyState text="Secret-reference inventory is not available." />}
    </div>
  </section>;
}

function Metric({ label, value, icon: Icon }: any) {
  return <div className="rounded-2xl border border-white/10 bg-white/[0.035] p-4"><div className="flex items-center justify-between"><p className="text-[10px] uppercase tracking-wider text-white/40">{label}</p><Icon size={15} className="text-[#c7a96b]" /></div><p className="mt-3 text-2xl font-semibold tabular-nums">{value ?? "—"}</p></div>;
}
function SectionTitle({ icon: Icon, title, subtitle }: any) { return <div className="flex items-start gap-3"><Icon size={18} className="mt-0.5 text-[#c7a96b]" /><div><h2 className="text-sm font-semibold">{title}</h2><p className="mt-1 text-[10px] text-white/40">{subtitle}</p></div></div>; }
function StatePill({ value }: { value: string }) {
  const text = String(value || "unknown");
  const good = /active|enabled|approved|healthy|reachable|present|ready|completed|success/i.test(text);
  const bad = /failed|error|disabled|missing|unreachable|blocked/i.test(text);
  return <span className={`inline-flex max-w-full items-center rounded-full border px-2 py-1 text-[9px] font-semibold uppercase tracking-wider ${good ? "border-emerald-400/20 bg-emerald-400/10 text-emerald-200" : bad ? "border-red-400/20 bg-red-400/10 text-red-200" : "border-white/10 bg-white/5 text-white/50"}`}>{text.replaceAll("_", " ")}</span>;
}
function ProbeRow({ label, state }: { label: string; state: ActionState }) {
  return <div className="flex items-center justify-between gap-2 rounded-lg border border-white/10 bg-black/20 px-3 py-2"><span className="text-[10px] capitalize text-white/60">{label}</span>{state.loading ? <span className="text-[10px] text-white/40">Checking…</span> : state.error ? <span className="inline-flex items-center gap-1 text-[10px] text-red-200"><XCircle size={12} /> failed</span> : state.data ? <span className="inline-flex items-center gap-1 text-[10px] text-emerald-200"><CheckCircle2 size={12} /> verified response</span> : <span className="text-[10px] text-white/35">not checked</span>}</div>;
}
function PanelError({ state }: { state: ActionState }) { return state.error ? <p role="alert" className="mt-3 text-xs text-red-200">Live request failed: {state.error}</p> : null; }
function DataGroups({ value }: { value: Record<string, Record<string, number>> }) {
  const entries = Object.entries(value || {});
  if (!entries.length) return <EmptyState text="No persisted records were returned for this period." />;
  return <div className="mt-4 space-y-3">{entries.map(([name, statuses]) => <div key={name} className="rounded-xl border border-white/10 bg-black/20 p-3"><p className="text-xs font-semibold">{name}</p><div className="mt-2 flex flex-wrap gap-2">{Object.entries(statuses).map(([status, count]) => <span key={status} className="rounded-lg bg-white/5 px-2 py-1 text-[10px] text-white/60">{status}: <strong className="text-white">{count}</strong></span>)}</div></div>)}</div>;
}
function EmptyState({ text }: { text: string }) { return <div className="mt-4 rounded-xl border border-dashed border-white/15 p-4 text-xs leading-5 text-white/40">{text}</div>; }
function LoadingScreen({ label }: { label: string }) { return <main className="flex min-h-dvh items-center justify-center bg-[#090909] px-5 text-sm text-white/60"><RefreshCw size={16} className="mr-2 animate-spin text-[#c7a96b]" />{label}</main>; }
function ErrorScreen({ message }: { message: string }) { return <main className="flex min-h-dvh items-center justify-center bg-[#090909] px-5 text-center text-sm text-red-200"><AlertTriangle size={17} className="mr-2" />{message}</main>; }
function AccessDenied({ email, signedIn, signInWithMagicLink }: { email: string; signedIn: boolean; signInWithMagicLink: (email: string) => Promise<{ error: string | null }> }) {
  const [address, setAddress] = useState(email);
  const [sending, setSending] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSending(true);
    setMessage(null);
    setError(null);
    try {
      const result = await signInWithMagicLink(address);
      if (result.error) setError(result.error);
      else setMessage("Sign-in link sent. Check your inbox and open the link on this device.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not send the sign-in link.");
    } finally {
      setSending(false);
    }
  };

  return <main className="flex min-h-dvh items-center justify-center bg-[#090909] px-5 text-[#f5f0e6]">
    <div className="w-full max-w-md rounded-2xl border border-[#b99a5b]/25 bg-white/[0.035] p-6 shadow-2xl shadow-black/30">
      <div className="flex h-11 w-11 items-center justify-center rounded-2xl border border-[#b99a5b]/40 bg-[#b99a5b]/10 text-[#d8bd82]"><ShieldCheck size={22} /></div>
      <p className="mt-5 text-[10px] font-semibold uppercase tracking-[0.25em] text-[#c5a96b]">ChatB2K · Secure access</p>
      <h1 className="mt-2 text-xl font-semibold">Sign in to Omni Orchestrator</h1>
      <p className="mt-2 text-sm leading-6 text-white/55">{signedIn ? `The current session (${email}) does not have Omni administrator access. Sign in with an approved administrator email.` : "Omni operations are restricted to authorized administrator sessions. Request a secure sign-in link to continue."}</p>
      <form onSubmit={submit} className="mt-5 space-y-3">
        <label htmlFor="omni-signin-email" className="block text-xs font-medium text-white/65">Administrator email</label>
        <input id="omni-signin-email" type="email" autoComplete="email" required value={address} onChange={(event) => setAddress(event.target.value)} placeholder="you@example.com" className="w-full rounded-xl border border-white/15 bg-black/30 px-4 py-3 text-sm text-white outline-none transition placeholder:text-white/25 focus:border-[#c7a96b]/70" />
        <button type="submit" disabled={sending || !address.trim()} className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-[#c7a96b]/60 bg-[#b99a5b] px-4 py-3 text-sm font-semibold text-[#17130b] transition hover:bg-[#d1b574] disabled:cursor-not-allowed disabled:opacity-50">
          {sending ? <RefreshCw size={15} className="animate-spin" /> : <LockKeyhole size={15} />}
          {sending ? "Sending secure link…" : "Sign in with email"}
        </button>
      </form>
      {message && <p role="status" className="mt-3 rounded-lg border border-emerald-400/20 bg-emerald-400/5 p-3 text-xs leading-5 text-emerald-200">{message}</p>}
      {error && <p role="alert" className="mt-3 rounded-lg border border-red-400/20 bg-red-400/5 p-3 text-xs leading-5 text-red-200">{error}</p>}
      <p className="mt-4 text-[10px] leading-5 text-white/35">Access is granted only after the authenticated session passes the existing administrator authorization checks.</p>
    </div>
  </main>;
}
