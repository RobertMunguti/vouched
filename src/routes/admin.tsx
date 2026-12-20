import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { Flag, KeyRound, LayoutDashboard, ListChecks, Settings, Users } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { AccountPanel } from "@/components/AccountPanel";
import { DashboardShell, Initials, StatCard, type NavItem } from "@/components/DashboardShell";
import { Gate, Panel, StatusBadge } from "@/components/Gate";
import { MockDataSkeleton, useMockDataLoading } from "@/components/MockDataSkeleton";
import { ReferralsSection } from "@/components/ReferralsSection";
import { MONTHLY_SUBSCRIPTION_KES } from "@/lib/pricing";
import { useStore } from "@/lib/store";
import type { MockDb, ProfessionalListing } from "@/lib/types";

export const Route = createFileRoute("/admin")({
  head: () => ({
    meta: [
      { title: "Admin — Vouched" },
      { name: "description", content: "Moderate listings, referrals, and reports." },
      { property: "og:title", content: "Admin — Vouched" },
      { property: "og:description", content: "Moderate listings, referrals, and reports." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: () => <Gate role="admin"><AdminDash /></Gate>,
});

const ownerName = (db: MockDb, l: ProfessionalListing) => db.profiles.find((p) => p.id === l.profileId)?.fullName ?? "Unknown";
const nameOfListing = (db: MockDb, listingId: string) => {
  const l = db.listings.find((x) => x.id === listingId);
  return l ? ownerName(db, l) : "Unknown";
};

function AdminDash() {
  const { db, user, approveListing, setListingStatus, setUserStatus, resolveReport } = useStore();
  const loading = useMockDataLoading();
  const [section, setSection] = useState("overview");
  const [q, setQ] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  if (loading) return <MockDataSkeleton variant="dashboard" />;

  const pending = db.listings.filter((l) => l.status === "pending");
  const openReports = db.reports.filter((r) => r.status === "open");
  const subs = db.subscriptions.filter((s) => s.isSubscribed).length;
  const removals = db.listings.filter((l) => l.removalRequested).length;
  const growth = db.stats?.accountsByMonth ?? [];
  const maxTotal = Math.max(1, ...growth.map((g) => g.total));

  const nav: NavItem[] = [
    { id: "overview", label: "Overview", icon: LayoutDashboard },
    { id: "listings", label: "Listings", icon: ListChecks, badge: pending.length + removals },
    { id: "reports", label: "Reports", icon: Flag, badge: openReports.length },
    { id: "users", label: "Users", icon: Users },
    { id: "referrals", label: "Referrals", icon: KeyRound },
    { id: "account", label: "Account", icon: Settings },
  ];

  const filtered = db.listings.filter((l) => {
    const hay = `${ownerName(db, l)} ${l.headline} ${l.location}`.toLowerCase();
    return (statusFilter === "all" || l.status === statusFilter) && hay.includes(q.toLowerCase());
  });

  const approve = async (id: string, msg: string) => { if (await approveListing(id)) toast.success(msg); };
  const setStatus = async (id: string, s: "suspended" | "pending", msg: string) => { if (await setListingStatus(id, s)) toast.success(msg); };

  const PendingRow = ({ l }: { l: ProfessionalListing }) => (
    <li className="flex flex-wrap items-center justify-between gap-3 py-3">
      <div>
        <p className="font-medium">{ownerName(db, l)}</p>
        <p className="text-sm text-muted-foreground">{l.headline || "(listing not filled in yet)"}</p>
      </div>
      <div className="flex gap-2">
        <Button size="sm" onClick={() => approve(l.id, "Approved — referral code generated")}>Approve</Button>
        <Button size="sm" variant="outline" onClick={() => setStatus(l.id, "suspended", "Listing rejected")}>Reject</Button>
      </div>
    </li>
  );

  return (
    <DashboardShell nav={nav} active={section} onChange={setSection} heading={<h1 className="text-3xl font-semibold">Admin</h1>}>
      {section === "overview" && (
        <>
          <div className="grid grid-cols-2 gap-4 xl:grid-cols-3">
            <StatCard label="Active subscribers" value={subs.toLocaleString()} />
            <StatCard label="MRR (KES)" value={(subs * MONTHLY_SUBSCRIPTION_KES).toLocaleString()} hint={`${subs} × KES ${MONTHLY_SUBSCRIPTION_KES.toLocaleString("en-KE")}`} />
            <StatCard label="Approved pros" value={db.listings.filter((l) => l.status === "approved").length} />
            <StatCard label="Pending listings" value={pending.length} />
            <StatCard label="Open reports" value={openReports.length} />
            <StatCard label="Total accounts" value={db.profiles.length} />
          </div>
          {growth.length > 0 && (
            <Panel title="Account growth">
              <div className="flex h-32 items-end gap-2">
                {growth.map((g) => (
                  <div key={g.label} className="flex flex-1 flex-col items-center justify-end gap-1" style={{ height: "100%" }}>
                    <span className="text-xs text-muted-foreground">{g.total}</span>
                    <div className="w-full rounded-t-md bg-primary/80" style={{ height: `${Math.max(6, (g.total / maxTotal) * 80)}%` }} />
                  </div>
                ))}
              </div>
              <div className="mt-2 flex justify-between text-xs text-muted-foreground">{growth.map((g) => <span key={g.label} className="flex-1 text-center">{g.label}</span>)}</div>
            </Panel>
          )}
          <Panel title={`Pending listings (${pending.length})`}>
            {pending.length === 0 ? (
              <div className="rounded-md border border-dashed p-4"><p className="font-medium">All caught up</p><p className="mt-1 text-sm text-muted-foreground">New professional listings will appear here for review.</p></div>
            ) : <ul className="divide-y">{pending.map((l) => <PendingRow key={l.id} l={l} />)}</ul>}
          </Panel>
        </>
      )}

      {section === "listings" && (
        <Panel title={`All listings (${filtered.length})`}>
          <div className="mb-4 flex flex-wrap gap-2">
            <Input className="max-w-xs" placeholder="Search name, headline, location" value={q} onChange={(e) => setQ(e.target.value)} />
            <select className="h-9 rounded-md border bg-card px-3 text-sm" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
              <option value="all">All statuses</option>
              <option value="pending">Pending</option>
              <option value="approved">Approved</option>
              <option value="suspended">Suspended</option>
            </select>
          </div>
          {filtered.length === 0 ? (
            <div className="rounded-md border border-dashed p-4"><p className="font-medium">No listings match</p><p className="mt-1 text-sm text-muted-foreground">Try a different search or status filter.</p></div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[640px] text-sm">
                <thead><tr className="text-left text-muted-foreground"><th className="py-2 font-medium">Professional</th><th className="font-medium">Location</th><th className="font-medium">Status</th><th className="text-right font-medium">Actions</th></tr></thead>
                <tbody className="divide-y">
                  {filtered.map((l) => (
                    <tr key={l.id}>
                      <td className="py-3">
                        <div className="flex items-center gap-3">
                          <Initials name={ownerName(db, l)} className="size-8 text-xs" />
                          <div><p className="font-medium">{ownerName(db, l)}</p><p className="max-w-xs truncate text-xs text-muted-foreground">{l.headline || "(empty)"}</p></div>
                        </div>
                      </td>
                      <td>{l.location || "—"}</td>
                      <td>
                        <StatusBadge status={l.status} />
                        {l.removalRequested && <span className="ml-2 rounded-full bg-muted px-2 py-0.5 text-xs">Removal requested</span>}
                      </td>
                      <td className="space-x-2 text-right">
                        {l.status !== "approved" && <Button size="sm" onClick={() => approve(l.id, l.status === "pending" ? "Approved — referral code generated" : "Listing reinstated")}>{l.status === "pending" ? "Approve" : "Reinstate"}</Button>}
                        {l.status !== "suspended" && <Button size="sm" variant="outline" onClick={() => setStatus(l.id, "suspended", l.removalRequested ? "Listing removed" : "Listing suspended")}>{l.removalRequested ? "Remove" : "Suspend"}</Button>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Panel>
      )}

      {section === "reports" && (
        <Panel title={`Reports (${openReports.length} open)`}>
          {openReports.length === 0 && <p className="mb-4 rounded-md border border-dashed p-4 text-sm text-muted-foreground">No open reports. You’re all caught up.</p>}
          <ul className="divide-y">
            {db.reports.map((r) => {
              const l = db.listings.find((x) => x.id === r.listingId);
              const reporter = db.profiles.find((p) => p.id === r.reporterProfileId)?.fullName ?? "Unknown";
              return (
                <li key={r.id} className="space-y-2 py-3">
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-medium">{nameOfListing(db, r.listingId)}</p>
                    <StatusBadge status={r.status} />
                  </div>
                  <p className="text-sm text-muted-foreground">“{r.reason}” <span className="text-xs">— reported by {reporter}</span></p>
                  {r.status === "open" && (
                    <div className="flex gap-2">
                      <Button size="sm" variant="destructive" disabled={l?.status === "suspended"} onClick={async () => { if (await setListingStatus(r.listingId, "suspended")) { await resolveReport(r.id); toast.success("Listing suspended"); } }}>
                        {l?.status === "suspended" ? "Already suspended" : "Suspend"}
                      </Button>
                      <Button size="sm" variant="ghost" onClick={() => resolveReport(r.id)}>Dismiss</Button>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </Panel>
      )}

      {section === "users" && (
        <Panel title={`Users (${db.profiles.length})`}>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-sm">
              <thead><tr className="text-left text-muted-foreground"><th className="py-2 font-medium">Name</th><th className="font-medium">Role</th><th className="font-medium">Verified</th><th className="font-medium">Status</th><th className="text-right font-medium">Actions</th></tr></thead>
              <tbody className="divide-y">
                {db.profiles.map((p) => (
                  <tr key={p.id}>
                    <td className="py-3">
                      <div className="flex items-center gap-3">
                        <Initials name={p.fullName} className="size-8 text-xs" />
                        <div><p className="font-medium">{p.fullName}</p><p className="text-xs text-muted-foreground">{p.email}</p></div>
                      </div>
                    </td>
                    <td className="capitalize">{p.role}</td>
                    <td>{p.verified ? "Yes" : "No"}</td>
                    <td><StatusBadge status={p.status ?? "active"} /></td>
                    <td className="text-right">
                      {p.role !== "admin" && p.id !== user?.id && (
                        p.status === "suspended"
                          ? <Button size="sm" variant="outline" onClick={async () => { if (await setUserStatus(p.id, "active")) toast.success("Account reinstated"); }}>Reinstate</Button>
                          : <Button size="sm" variant="ghost" onClick={async () => { if (await setUserStatus(p.id, "suspended")) toast.success("Account suspended"); }}>Suspend</Button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>
      )}

      {section === "referrals" && <ReferralsSection />}

      {section === "account" && <AccountPanel />}
    </DashboardShell>
  );
}