import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { useStore } from "@/lib/store";

export interface NavItem {
  id: string;
  label: string;
  icon: LucideIcon;
  badge?: number | undefined;
}

export function Initials({ name, className = "size-11 text-sm" }: { name: string; className?: string }) {
  const text = name.split(" ").filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join("") || "?";
  return <span className={`grid shrink-0 place-items-center rounded-full bg-accent font-semibold text-accent-foreground ${className}`}>{text}</span>;
}

/** Sidebar on desktop, scrollable pill bar on mobile. Used by the member, professional and admin dashboards. */
export function DashboardShell({
  nav, active, onChange, heading, children,
}: {
  nav: NavItem[];
  active: string;
  onChange: (id: string) => void;
  heading: ReactNode;
  children: ReactNode;
}) {
  const { user } = useStore();
  return (
    <div className="grid gap-6 py-8 lg:grid-cols-[230px_1fr] lg:gap-10 lg:py-10">
      <aside className="lg:sticky lg:top-20 lg:self-start">
        <div className="hidden items-center gap-3 rounded-2xl border bg-card p-4 lg:flex">
          <Initials name={user?.fullName ?? ""} />
          <div className="min-w-0">
            <p className="truncate font-semibold">{user?.fullName}</p>
            <p className="text-xs capitalize text-muted-foreground">{user?.role}</p>
          </div>
        </div>
        <nav className="-mx-1 flex gap-1 overflow-x-auto px-1 pb-1 lg:mx-0 lg:mt-3 lg:flex-col lg:overflow-visible lg:px-0">
          {nav.map(({ id, label, icon: I, badge }) => (
            <button
              key={id}
              type="button"
              onClick={() => onChange(id)}
              aria-current={active === id ? "page" : undefined}
              className={`flex shrink-0 items-center gap-2.5 rounded-full px-4 py-2 text-sm font-medium transition-colors lg:rounded-lg ${
                active === id ? "bg-accent text-accent-foreground" : "text-muted-foreground hover:bg-muted hover:text-foreground"
              }`}
            >
              <I className="size-4" />
              <span>{label}</span>
              {badge ? <span className="ml-auto rounded-full bg-primary px-1.5 text-[11px] font-semibold text-primary-foreground">{badge}</span> : null}
            </button>
          ))}
        </nav>
      </aside>
      <div className="min-w-0 space-y-6">
        {heading}
        {children}
      </div>
    </div>
  );
}

export function StatCard({ label, value, hint }: { label: string; value: ReactNode; hint?: string }) {
  return (
    <div className="rounded-2xl border bg-card p-5">
      <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">{label}</p>
      <p className="mt-1 font-display text-2xl font-semibold">{value}</p>
      {hint && <p className="mt-1 text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}