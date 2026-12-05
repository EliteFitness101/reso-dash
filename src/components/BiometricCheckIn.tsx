import { ShieldCheck } from "lucide-react";

export function BiometricCheckIn() {
  return (
    <section className="glass-card rounded-3xl p-5 space-y-3">
      <div className="flex items-center gap-2 text-gold"><ShieldCheck size={17} /><p className="text-[10px] uppercase tracking-[0.3em]">Private progress records</p></div>
      <h2 className="font-display text-xl font-semibold">Biometric check-in</h2>
      <p className="text-sm leading-6 text-muted-foreground">
        Secure check-in submission is not connected to an authenticated server endpoint yet. This form is paused so measurements are not stored only in this browser or presented as synced account history.
      </p>
      <p className="text-xs text-muted-foreground">Your existing account and payment records are unchanged. Check-in history will appear here after the account-linked submission and read permissions are verified.</p>
    </section>
  );
}
