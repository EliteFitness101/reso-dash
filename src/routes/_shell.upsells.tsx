import { createFileRoute } from "@tanstack/react-router";
import { ShieldCheck } from "lucide-react";

export const Route = createFileRoute("/_shell/upsells")({ component: UpsellsPage });

function UpsellsPage() {
  return (
    <section className="glass-card rounded-3xl p-6 space-y-3">
      <div className="flex items-center gap-2 text-gold"><ShieldCheck size={17} /><p className="text-[10px] uppercase tracking-[0.3em]">Verified offers only</p></div>
      <h1 className="font-display text-xl font-semibold">Your next chapter</h1>
      <p className="text-sm leading-6 text-muted-foreground">
        No upgrade is displayed until its price, availability, entitlement rules and live payment route are returned by the canonical ResoFit catalog. This prevents sample offers or simulated payments from being presented as purchasable products.
      </p>
      <p className="text-xs text-muted-foreground">Your current access and saved plan are not changed by this screen.</p>
    </section>
  );
}
