export function MacroEngine() {
  return (
    <section className="glass-card rounded-3xl p-5 space-y-3" aria-live="polite">
      <p className="text-[10px] uppercase tracking-[0.3em] text-gold">Personalized nutrition</p>
      <h2 className="font-display text-lg font-semibold">Your meal plan is not loaded yet</h2>
      <p className="text-sm leading-6 text-muted-foreground">
        Meal targets, ingredients, dietary restrictions and completion tracking will appear here after your
        account has a verified, server-saved personalized plan. No sample profile or assumed food restriction
        is being applied to this account.
      </p>
      <a href="/onboarding" className="inline-flex rounded-xl gold-bg px-4 py-3 text-xs font-bold uppercase tracking-widest text-background">
        Complete personalized onboarding
      </a>
    </section>
  );
}
