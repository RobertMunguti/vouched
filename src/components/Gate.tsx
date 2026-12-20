import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { MockDataSkeleton } from "@/components/MockDataSkeleton";
import { useStore } from "@/lib/store";
import type { Role } from "@/lib/types";

/** Client-side role guard (the server enforces the same rules on every request). Pass one role or a list of allowed roles. */
export function Gate({ role, children }: { role: Role | Role[]; children: ReactNode }) {
  const { user, authReady } = useStore();
  if (!authReady) return <MockDataSkeleton variant="dashboard" />;
  const allowed = Array.isArray(role) ? role : [role];
  if (!user || !allowed.includes(user.role)) {
    const label = allowed.map((r) => `${r}s`).join(" or ");
    return (
      <div className="py-24 text-center">
        <h1 className="text-2xl font-semibold">This area is for {label}</h1>
        <p className="mt-2 text-muted-foreground">Log in with the right account to continue.</p>
        <Link to="/login" className="mt-4 inline-block text-primary hover:underline">Log in</Link>
      </div>
    );
  }
  return <>{children}</>;
}

export function Panel({ title, children, action }: { title: string; children: ReactNode; action?: ReactNode }) {
  return (
    <section className="rounded-2xl border bg-card p-5 sm:p-6">
      <div className="mb-4 flex items-center justify-between gap-3">
        <h2 className="text-xl font-semibold">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

export function StatusBadge({ status }: { status: string }) {
  const cls =
    status === "approved" || status === "resolved" || status === "active" ? "bg-success/15 text-success" :
    status === "pending" || status === "open" ? "bg-warning/20 text-foreground" :
    "bg-destructive/15 text-destructive";
  return <span className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize ${cls}`}>{status}</span>;
}