import { useEffect, useState } from "react";
import { ArrowRight, CheckCircle2, LoaderCircle, Utensils } from "lucide-react";
import { Link } from "@tanstack/react-router";
import { useAuth } from "@/lib/auth-context";
import { supabase } from "@/lib/supabase-browser";

type SavedPlan = {
  ok: boolean;
  plan_id?: string | null;
  plan?: {
    summary?: { targetKcal?: number; proteinG?: number; carbsG?: number; fatG?: number; goal?: string };
    days?: Array<{
      day: number;
      meals?: Record<string, string>;
      workout?: string | { name?: string; focus?: string; exercises?: string[] };
      lifestyleHack?: string;
      consistencyTarget?: string;
    }>;
    shoppingList?: string[];
  } | null;
  experience?: { teaser?: { headline?: string } };
};

export function MacroEngine() {
  const { session } = useAuth();
  const [plan, setPlan] = useState<SavedPlan | null>(null);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => {
    let active = true;
    setPlan(null);
    setMessage("");
    if (!session || !supabase) {
      setLoading(false);
      return () => { active = false; };
    }

    async function loadSavedPlan() {
      setLoading(true);
      try {
        const { data: claim, error: claimError } = await supabase!.functions.invoke("claim-dashboard-entitlement");
        if (claimError) throw claimError;
        const experience = claim?.plan_entitled
          ? (claim?.plan_experience ?? claim?.experience)
          : null;
        if (!experience?.product_sku || !experience?.entitlement_id) {
          if (active) setMessage("No active personalized meal-and-workout entitlement is linked to this account.");
          return;
        }

        const { data, error } = await supabase!.functions.invoke("resofit-personal-plan", {
          body: { action: "get", product_sku: experience.product_sku },
        });
        if (error) throw error;
        if (!active) return;
        if (!data?.ok || !data?.plan) {
          setMessage("Your purchase is verified, but a saved personalized plan has not been generated yet. Complete onboarding to create it.");
          return;
        }
        setPlan(data as SavedPlan);
      } catch (error) {
        if (active) setMessage(error instanceof Error ? error.message : "We could not load your saved plan. Please try again.");
      } finally {
        if (active) setLoading(false);
      }
    }

    void loadSavedPlan();
    return () => { active = false; };
  }, [session?.access_token]);

  if (loading) {
    return <div className="glass-card rounded-3xl p-6 flex items-center gap-3 text-sm text-muted-foreground"><LoaderCircle className="animate-spin text-gold" size={18} /> Loading your account-linked meal plan…</div>;
  }

  if (!plan?.plan) {
    return (
      <section className="glass-card rounded-3xl p-5 space-y-3">
        <div className="flex items-center gap-2 text-gold"><Utensils size={16} /><p className="text-[10px] uppercase tracking-[0.3em]">Personalized nutrition</p></div>
        <h2 className="font-display text-lg font-semibold">Your saved meal plan</h2>
        <p role="status" className="text-sm leading-6 text-muted-foreground">{message || "Sign in to retrieve the plan attached to your verified ResoFit entitlement."}</p>
        <Link to="/onboarding" className="inline-flex items-center gap-2 rounded-xl gold-bg px-4 py-3 text-xs font-bold uppercase tracking-widest text-background">Open onboarding <ArrowRight size={14} /></Link>
      </section>
    );
  }

  const summary = plan.plan.summary;
  return (
    <div className="space-y-4">
      <section className="glass-card-gold rounded-3xl p-5">
        <div className="flex items-center gap-2 text-gold"><CheckCircle2 size={15} /><p className="text-[10px] uppercase tracking-[0.3em]">Saved to your ResoFit account</p></div>
        <h1 className="mt-2 font-display text-xl font-semibold">{plan.experience?.teaser?.headline || "Your personalized meal plan"}</h1>
        <p className="mt-1 text-[10px] text-muted-foreground">Verified plan record · {plan.plan_id || "account-linked"}</p>
        {summary && <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
          {[["Daily target", summary.targetKcal, "kcal"], ["Protein", summary.proteinG, "g"], ["Carbs", summary.carbsG, "g"], ["Fat", summary.fatG, "g"]].map(([label, value, unit]) => <div key={String(label)} className="rounded-xl border border-border bg-background/30 p-3"><p className="text-[9px] uppercase tracking-widest text-muted-foreground">{label}</p><p className="mt-1 font-display text-lg font-semibold tabular">{value ?? "—"} <span className="text-[10px] text-muted-foreground">{unit}</span></p></div>)}
        </div>}
      </section>

      <section className="space-y-3">
        {(plan.plan.days ?? []).slice(0, 7).map((day) => (
          <article key={day.day} className="glass-card rounded-2xl p-4">
            <p className="text-[10px] uppercase tracking-[0.25em] text-gold">Day {day.day}</p>
            <div className="mt-3 space-y-3">
              {day.meals && Object.entries(day.meals).map(([meal, description]) => <div key={meal}><p className="text-[9px] uppercase tracking-widest text-muted-foreground">{meal}</p><p className="mt-0.5 text-sm">{description}</p></div>)}
            </div>
            {day.workout && <div className="mt-3 rounded-xl border border-border p-3"><p className="text-[9px] uppercase tracking-widest text-gold">Training</p><p className="mt-1 text-sm font-semibold">{typeof day.workout === "string" ? day.workout : day.workout.name || day.workout.focus || "Personalized session"}</p>{typeof day.workout !== "string" && day.workout.exercises && <ul className="mt-2 list-disc pl-4 text-xs text-muted-foreground">{day.workout.exercises.map((exercise) => <li key={exercise}>{exercise}</li>)}</ul>}</div>}
            {day.lifestyleHack && <p className="mt-3 text-xs leading-5 text-muted-foreground">{day.lifestyleHack}</p>}
          </article>
        ))}
      </section>

      {plan.plan.shoppingList?.length ? <section className="glass-card rounded-2xl p-4"><h2 className="font-display text-base font-semibold">Shopping list</h2><ul className="mt-2 list-disc space-y-1 pl-5 text-xs text-muted-foreground">{plan.plan.shoppingList.map((item) => <li key={item}>{item}</li>)}</ul></section> : null}
    </div>
  );
}
