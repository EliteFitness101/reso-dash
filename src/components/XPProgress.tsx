import { Share2, Trophy } from "lucide-react";
import { useEffect, useState } from "react";
import { useAuth } from "@/lib/auth-context";
import { supabase } from "@/lib/supabase-browser";

export const XP_MILESTONES = [
  "Verified account",
  "Personalized profile",
  "Saved meal and workout plan",
  "Daily accountability",
  "Progress check-in",
  "Seven-day consistency cycle",
] as const;

type ProgressState = { xp: number; dayCount: number; tier: string };

export function XPProgress() {
  const { user } = useAuth();
  const [state, setState] = useState<ProgressState | null>(null);
  const [loading, setLoading] = useState(true);
  const [shared, setShared] = useState(false);

  useEffect(() => {
    let active = true;
    setState(null);
    setLoading(true);
    async function load() {
      if (!supabase || !user) {
        if (active) setLoading(false);
        return;
      }
      const { data, error } = await supabase
        .from("resofit_member_states")
        .select("xp_total,day_count,tier,profile_verified")
        .eq("user_id", user.id)
        .maybeSingle();
      if (!active) return;
      if (!error && data?.profile_verified === true) {
        setState({
          xp: Number(data.xp_total ?? 0),
          dayCount: Number(data.day_count ?? 0),
          tier: String(data.tier ?? "Foundation"),
        });
      }
      setLoading(false);
    }
    void load();
    return () => { active = false; };
  }, [user?.id]);

  const shareProgress = async () => {
    if (!state) return;
    const text = `My ResoFit journey: Day ${state.dayCount}, ${state.xp.toLocaleString()} XP. Building healthier habits one milestone at a time. #ResoFit #ResoFlex`;
    try {
      if (navigator.share) await navigator.share({ title: "My ResoFit Progress", text, url: window.location.href });
      else await navigator.clipboard.writeText(`${text}\n${window.location.href}`);
      setShared(true);
    } catch {
      // A cancelled share does not change member progress.
    }
  };

  if (loading) return <section className="glass-card rounded-3xl p-5 text-sm text-muted-foreground">Loading account progress…</section>;
  if (!state) return <section className="glass-card rounded-3xl p-5 text-sm text-muted-foreground">Your server-backed progress will appear after your member state is provisioned.</section>;

  const target = 900;
  const progress = Math.min(100, Math.round((state.xp / target) * 100));
  return (
    <section className="glass-card-gold rounded-3xl p-5" aria-label="ResoFit account progress">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-[10px] uppercase tracking-[0.28em] text-gold">ResoFit Progress</p>
          <h2 className="mt-1 font-display text-xl font-semibold">{state.tier}</h2>
          <p className="mt-1 text-xs text-muted-foreground">Day {state.dayCount} · {state.xp.toLocaleString()} XP</p>
        </div>
        <Trophy className="h-7 w-7 text-gold" aria-hidden="true" />
      </div>
      <div className="mt-4 h-2 overflow-hidden rounded-full bg-background/70" aria-label={`${progress}% toward the next progress threshold`}>
        <div className="h-full rounded-full gold-bg transition-all" style={{ width: `${progress}%` }} />
      </div>
      <p className="mt-2 text-[10px] text-muted-foreground">{Math.max(0, target - state.xp).toLocaleString()} XP to the next progress threshold.</p>
      <button type="button" onClick={() => void shareProgress()} disabled={shared} className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl gold-bg py-3 text-xs font-bold uppercase tracking-[0.16em] text-background disabled:opacity-60">
        <Share2 size={15} /> {shared ? "Progress shared" : "Share my progress"}
      </button>
      <p className="mt-2 text-center text-[10px] leading-4 text-muted-foreground">XP and journey progress are read from your authenticated ResoFit member record. Sharing does not award XP.</p>
    </section>
  );
}
