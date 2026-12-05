import { useEffect, useState, type FormEvent } from "react";
import { Activity, LoaderCircle, ShieldCheck } from "lucide-react";
import { useAuth } from "@/lib/auth-context";
import { supabase } from "@/lib/supabase-browser";

type Checkin = {
  id: string;
  measured_at: string;
  weight_kg: number;
  waist_cm: number;
  arm_cm: number;
  energy: number;
};

export function BiometricCheckIn() {
  const { user } = useAuth();
  const [history, setHistory] = useState<Checkin[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [weight, setWeight] = useState("");
  const [waist, setWaist] = useState("");
  const [arm, setArm] = useState("");
  const [energy, setEnergy] = useState("5");

  useEffect(() => {
    let active = true;
    setHistory([]);
    if (!user || !supabase) {
      setLoading(false);
      return () => { active = false; };
    }
    setLoading(true);
    void supabase.functions.invoke("resofit-member-provision", { body: { action: "checkin_list" } })
      .then(({ data, error: requestError }) => {
        if (!active) return;
        if (requestError) throw requestError;
        if (!data?.ok || !Array.isArray(data.checkins)) throw new Error(data?.error || "Check-in history could not be loaded.");
        setHistory(data.checkins as Checkin[]);
        setError("");
      })
      .catch((requestError: unknown) => {
        if (active) setError(requestError instanceof Error ? requestError.message : "Check-in history is temporarily unavailable.");
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [user?.id]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase || !user || saving) return;
    const values = { weight_kg: Number(weight), waist_cm: Number(waist), arm_cm: Number(arm), energy: Number(energy) };
    if (!Number.isFinite(values.weight_kg) || !Number.isFinite(values.waist_cm) ||
        !Number.isFinite(values.arm_cm) || !Number.isInteger(values.energy)) {
      setError("Enter valid measurements before saving.");
      return;
    }
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const { data, error: requestError } = await supabase.functions.invoke("resofit-member-provision", {
        body: { action: "checkin_create", ...values },
      });
      if (requestError) throw requestError;
      if (!data?.ok || !data?.checkin) throw new Error(data?.error || "The server did not confirm this check-in.");
      setHistory((current) => [data.checkin as Checkin, ...current].slice(0, 30));
      setNotice("Check-in saved to your authenticated ResoFit account.");
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Check-in could not be saved. No local-only record was created.");
    } finally {
      setSaving(false);
    }
  }

  if (!user) {
    return <section className="glass-card rounded-3xl p-5 space-y-2"><p className="text-[10px] uppercase tracking-[0.3em] text-gold">Private progress records</p><h2 className="font-display text-xl font-semibold">Sign in to check in</h2><p className="text-sm text-muted-foreground">Measurements are stored against your authenticated account, not this device.</p></section>;
  }

  return (
    <div className="space-y-4">
      <section className="glass-card rounded-3xl p-5 space-y-3">
        <div className="flex items-center gap-2 text-gold"><ShieldCheck size={17} /><p className="text-[10px] uppercase tracking-[0.3em]">Private account records</p></div>
        <h1 className="font-display text-xl font-semibold">Biometric check-in</h1>
        <p className="text-xs leading-5 text-muted-foreground">Submit your measurements to your authenticated ResoFit account. Only your signed-in account can retrieve its check-in history. Values are not used to change your plan automatically.</p>
        <form onSubmit={submit} className="grid grid-cols-2 gap-3">
          <label className="space-y-1.5"><span className="text-[10px] uppercase tracking-widest text-muted-foreground">Weight (kg)</span><input required type="number" min="25" max="350" step="0.1" value={weight} onChange={(e) => setWeight(e.target.value)} placeholder="e.g. 72.5" className="w-full rounded-xl border border-border bg-background/50 px-3 py-3 text-sm outline-none focus:border-gold/60" /></label>
          <label className="space-y-1.5"><span className="text-[10px] uppercase tracking-widest text-muted-foreground">Waist (cm)</span><input required type="number" min="30" max="250" step="0.1" value={waist} onChange={(e) => setWaist(e.target.value)} placeholder="e.g. 84" className="w-full rounded-xl border border-border bg-background/50 px-3 py-3 text-sm outline-none focus:border-gold/60" /></label>
          <label className="space-y-1.5"><span className="text-[10px] uppercase tracking-widest text-muted-foreground">Arm (cm)</span><input required type="number" min="10" max="100" step="0.1" value={arm} onChange={(e) => setArm(e.target.value)} placeholder="e.g. 31" className="w-full rounded-xl border border-border bg-background/50 px-3 py-3 text-sm outline-none focus:border-gold/60" /></label>
          <label className="space-y-1.5"><span className="text-[10px] uppercase tracking-widest text-muted-foreground">Energy (1–10)</span><select required value={energy} onChange={(e) => setEnergy(e.target.value)} className="w-full rounded-xl border border-border bg-background/50 px-3 py-3 text-sm outline-none focus:border-gold/60">{Array.from({ length: 10 }, (_, i) => <option key={i + 1} value={String(i + 1)}>{i + 1} / 10</option>)}</select></label>
          <button type="submit" disabled={saving} className="col-span-2 flex items-center justify-center gap-2 rounded-xl gold-bg py-3.5 text-xs font-bold uppercase tracking-[0.16em] text-background disabled:opacity-50">{saving ? <LoaderCircle className="animate-spin" size={15} /> : <Activity size={15} />}{saving ? "Saving securely…" : "Save check-in"}</button>
        </form>
        {error && <p role="alert" className="text-xs text-red-400">{error}</p>}
        {notice && <p role="status" className="text-xs text-gold">{notice}</p>}
      </section>

      <section className="glass-card rounded-3xl p-5 space-y-3">
        <div className="flex items-center justify-between"><div><p className="text-[10px] uppercase tracking-[0.25em] text-gold">Account history</p><h2 className="mt-1 font-display text-lg font-semibold">Recent check-ins</h2></div><span className="text-[10px] text-muted-foreground">{history.length} records</span></div>
        {loading ? <p className="text-xs text-muted-foreground">Loading your private history…</p> : history.length === 0 ? <p className="text-xs leading-5 text-muted-foreground">No check-ins have been saved to this account yet.</p> : <div className="space-y-2">
          {history.map((item) => <article key={item.id} className="rounded-2xl border border-border bg-background/30 p-3">
            <p className="text-[10px] text-muted-foreground">{new Date(item.measured_at).toLocaleString()}</p>
            <div className="mt-2 grid grid-cols-4 gap-2">
              {[["Weight", item.weight_kg, "kg"], ["Waist", item.waist_cm, "cm"], ["Arm", item.arm_cm, "cm"], ["Energy", item.energy, "/10"]].map(([label, value, unit]) => <div key={String(label)}><p className="text-[9px] uppercase tracking-widest text-muted-foreground">{label}</p><p className="mt-1 text-sm font-semibold tabular-nums">{value}<span className="ml-0.5 text-[9px] text-muted-foreground">{unit}</span></p></div>)}
            </div>
          </article>)}
        </div>}
      </section>
    </div>
  );
}
