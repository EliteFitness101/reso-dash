import { useAuth } from "@/lib/auth-context";
import { AdminToggle } from "./AdminToggle";

export function AppHeader() {
  const { user } = useAuth();
  const displayName = user?.user_metadata?.full_name || user?.email?.split("@")[0] || "Member";
  return (
    <header className="relative z-10 mx-auto w-full max-w-md px-4 pt-6">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-[10px] font-medium uppercase tracking-[0.3em] text-muted-foreground">
            ResoFlex
          </p>
          <h1 className="font-display text-2xl font-semibold leading-none tracking-tight">
            <span className="gold-text">OS</span>
            <span className="text-foreground/40"> / 04</span>
          </h1>
        </div>
        <div className="flex items-center gap-3">
          <div className="text-right">
            <p className="text-[10px] uppercase tracking-widest text-muted-foreground">Member</p>
            <p className="font-display text-sm font-semibold">{displayName}</p>
          </div>
          <div className="grid h-11 w-11 place-items-center rounded-full border border-gold/30 bg-gold/10 font-display text-sm font-semibold text-gold">
            {displayName.trim().slice(0, 1).toUpperCase()}
          </div>
        </div>
      </div>
      <div className="mt-3 flex items-center justify-between gap-2 text-[11px] text-muted-foreground">
        <div className="flex min-w-0 items-center gap-2">
          <span className="h-1 w-1 shrink-0 rounded-full bg-gold animate-pulse" />
          <span className="truncate uppercase tracking-wider">Authenticated member</span>
          <span className="text-border">·</span>
          <span className="truncate uppercase tracking-wider">Live account</span>
        </div>
        <AdminToggle />
      </div>
    </header>
  );
}
