import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { AlertTriangle, ArrowLeft, CheckCircle2, Clock3, ShieldCheck } from "lucide-react";
import { useAuth } from "@/lib/auth-context";
import { supabase } from "@/lib/supabase-browser";

export const Route = createFileRoute("/ceo-test-trial")({ component: CEOSafeTrialRenewal });

type RenewalReceipt = {
  ok?: boolean;
  action?: string;
  account?: string;
  request_id?: string;
  trial_starts_at?: string;
  trial_ends_at?: string;
  subscription_status?: string;
  paid_conversion?: boolean;
  consent_timestamps_preserved?: boolean;
  rights_and_publish_gates_unchanged?: boolean;
  persisted_run?: { id?: string; run_key?: string; status?: string };
};

function CEOSafeTrialRenewal() {
  const { user, isAdmin, loading } = useAuth();
  const [busy, setBusy] = useState(false);
  const [receipt, setReceipt] = useState<RenewalReceipt | null>(null);
  const [error, setError] = useState("");

  const isCEO = user?.email?.trim().toLowerCase() === "ceo@resofit.fit";

  async function renew() {
    if (!supabase || !isCEO || !isAdmin || busy) return;
    const confirmed = window.confirm(
      "Renew the approved test@resofit.fit Elite Media trial for exactly 7 days at no charge? This does not convert the account to a paid plan or change media-rights/publishing restrictions."
    );
    if (!confirmed) return;

    setBusy(true);
    setError("");
    setReceipt(null);
    try {
      const { data, error: invokeError } = await supabase.functions.invoke(
        "chatb2k-omnidimensional-control-plane",
        { body: { action: "renew_test_trial" } }
      );
      if (invokeError) throw new Error(invokeError.message || "The renewal request failed.");
      if (!data?.ok) throw new Error(data?.error || "The renewal was not accepted.");
      setReceipt(data as RenewalReceipt);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Renewal could not be completed.");
    } finally {
      setBusy(false);
    }
  }

  if (loading) {
    return <main className="mx-auto max-w-xl px-4 py-10 text-sm text-muted-foreground">Checking authenticated CEO access…</main>;
  }

  if (!user || !isCEO || !isAdmin) {
    return (
      <main className="min-h-dvh bg-background px-4 py-10 text-foreground">
        <section className="mx-auto max-w-xl rounded-3xl border border-red-500/30 bg-card p-6">
          <AlertTriangle className="text-red-300" size={20} />
          <h1 className="mt-3 text-xl font-semibold">CEO authorization required</h1>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">This control is restricted to the authenticated ceo@resofit.fit account with an assigned administrator role. No account changes were made.</p>
          <Link to="/today" className="mt-5 inline-flex items-center gap-2 text-sm text-gold"><ArrowLeft size={15} /> Return to Today</Link>
        </section>
      </main>
    );
  }

  return (
    <main className="min-h-dvh bg-background px-4 py-8 text-foreground">
      <section className="mx-auto max-w-xl rounded-3xl border border-gold/30 bg-card p-5 shadow-xl sm:p-7">
        <div className="flex items-center gap-2 text-gold"><ShieldCheck size={15} /><p className="text-[10px] font-semibold uppercase tracking-[0.3em]">ResoFit · CEO control</p></div>
        <h1 className="mt-2 font-display text-2xl font-semibold">Test account trial renewal</h1>
        <p className="mt-2 text-sm leading-6 text-muted-foreground">A narrowly scoped production action for the existing approved test account. It uses the authenticated CEO session and the deployed control-plane endpoint; it does not use the Admin toggle.</p>

        <div className="mt-5 rounded-2xl border border-border bg-background/60 p-4">
          <div className="flex items-center justify-between gap-3"><span className="text-xs text-muted-foreground">Account</span><strong className="text-sm">test@resofit.fit</strong></div>
          <div className="mt-3 flex items-center justify-between gap-3"><span className="text-xs text-muted-foreground">Renewal period</span><strong className="text-sm">7 days · no charge</strong></div>
          <div className="mt-3 flex items-center justify-between gap-3"><span className="text-xs text-muted-foreground">Paid conversion</span><strong className="text-sm">Disabled</strong></div>
          <div className="mt-3 flex items-center justify-between gap-3"><span className="text-xs text-muted-foreground">Rights / publishing gates</span><strong className="text-sm">Preserved</strong></div>
        </div>

        <button type="button" onClick={() => void renew()} disabled={busy || !supabase || !!receipt} className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl gold-bg px-4 py-3.5 text-xs font-bold uppercase tracking-[0.14em] text-background disabled:cursor-not-allowed disabled:opacity-60">
          <Clock3 size={15} /> {busy ? "Renewal in progress…" : receipt ? "Renewal recorded" : "Confirm 7-day test renewal"}
        </button>

        {error && <div role="alert" className="mt-4 rounded-xl border border-red-500/30 bg-red-500/5 p-3 text-sm text-red-200"><AlertTriangle size={15} className="mr-2 inline" />{error}</div>}

        {receipt && (
          <div role="status" className="mt-4 rounded-2xl border border-emerald-500/30 bg-emerald-500/5 p-4">
            <div className="flex items-center gap-2 text-emerald-300"><CheckCircle2 size={17} /><strong className="text-sm">Renewal action accepted</strong></div>
            <dl className="mt-3 space-y-2 text-xs">
              <div className="flex justify-between gap-3"><dt className="text-muted-foreground">Starts</dt><dd className="text-right">{receipt.trial_starts_at || "—"}</dd></div>
              <div className="flex justify-between gap-3"><dt className="text-muted-foreground">Ends</dt><dd className="text-right">{receipt.trial_ends_at || "—"}</dd></div>
              <div className="flex justify-between gap-3"><dt className="text-muted-foreground">Automation receipt</dt><dd className="text-right">{receipt.persisted_run?.id || "pending"}</dd></div>
            </dl>
            <p className="mt-3 text-[10px] leading-5 text-muted-foreground">The dashboard response is not the final verification. The database dates and both audit receipts must be independently read back.</p>
          </div>
        )}

        <Link to="/today" className="mt-6 inline-flex items-center gap-2 text-sm text-gold"><ArrowLeft size={15} /> Return to Today</Link>
      </section>
    </main>
  );
}
