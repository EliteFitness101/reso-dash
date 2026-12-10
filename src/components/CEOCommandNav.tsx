import { LayoutDashboard, Film, Globe2 } from "lucide-react";

type Section = "overview" | "bigo" | "sources";

const sections: { id: Section; label: string; href: string; icon: typeof LayoutDashboard }[] = [
  { id: "overview", label: "CEO Overview", href: "/ceo-growth", icon: LayoutDashboard },
  { id: "bigo", label: "BIGO Operations", href: "/bigo-ops", icon: Film },
  { id: "sources", label: "External Sources", href: "/external-sources", icon: Globe2 },
];

export function CEOCommandNav({ active }: { active: Section }) {
  return (
    <nav aria-label="CEO and Super Admin command center" className="flex flex-wrap gap-2">
      {sections.map((section) => {
        const Icon = section.icon;
        const selected = section.id === active;
        return (
          <a
            key={section.id}
            href={section.href}
            aria-current={selected ? "page" : undefined}
            className={
              "inline-flex items-center gap-2 rounded-full border px-3 py-2 text-[10px] font-bold uppercase tracking-[0.14em] transition-colors " +
              (selected
                ? "border-gold/40 bg-gold/10 text-gold"
                : "border-border bg-card/40 text-muted-foreground hover:border-gold/30 hover:text-gold")
            }
          >
            <Icon size={13} />
            {section.label}
          </a>
        );
      })}
    </nav>
  );
}
