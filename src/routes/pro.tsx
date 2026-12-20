import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { Copy, KeyRound, LayoutDashboard, Pencil, Settings } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { ListingForm } from "@/components/ListingForm";
import { AccountPanel } from "@/components/AccountPanel";
import { DashboardShell, StatCard, type NavItem } from "@/components/DashboardShell";
import { Gate, Panel, StatusBadge } from "@/components/Gate";
import { MockDataSkeleton, useMockDataLoading } from "@/components/MockDataSkeleton";
import { useStore } from "@/lib/store";
import type { ProfessionalListing } from "@/lib/types";

const MAX_LISTINGS = 5; // mirrors MAX_LISTINGS_PER_PRO in api.php

export const Route = createFileRoute("/pro")({
  head: () => ({
    meta: [
      { title: "Professional dashboard — Vouched" },
      { name: "description", content: "Manage your listings and referral code." },
      { property: "og:title", content: "Professional dashboard — Vouched" },
      { property: "og:description", content: "Manage your listings and referral code." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: () => <Gate role="professional"><ProDash /></Gate>,
});

function completeness(l: ProfessionalListing | undefined, verified: boolean) {
  const checks = [
    { label: "Headline (10+ characters)", ok: (l?.headline.trim().length ?? 0) >= 10 },
    { label: "Bio (40+ characters)", ok: (l?.bio.trim().length ?? 0) >= 40 },
    { label: "Location", ok: !!l?.location.trim() },
    { label: "At least one skill", ok: (l?.skillIds.length ?? 0) > 0 },
    { label: "Portfolio link", ok: !!l?.portfolioUrl.trim() },
    { label: "Phone verified", ok: verified },
  ];
  return { checks, pct: Math.round((checks.filter((c) => c.ok).length / checks.length) * 100) };
}

function ProDash() {
  const { db, user, createListing, saveListing, deleteListing, requestRemoval } = useStore();
  const loading = useMockDataLoading();
  const [section, setSection] = useState("overview");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [confirmRemoval, setConfirmRemoval] = useState<string | null>(null);

  const listings = db.listings.filter((l) => l.profileId === user?.id);
  const code = db.referralCodes.find((c) => c.ownerProfileId === user?.id);
  const redemptions = code ? db.redemptions.filter((r) => r.referralCodeId === code.id) : [];
  if (loading) return <MockDataSkeleton variant="dashboard" />;

  const editing = editingId ? listings.find((l) => l.id === editingId) : undefined;
  const nav: NavItem[] = [
    { id: "overview", label: "Overview", icon: LayoutDashboard },
    { id: "listings", label: "My listings", icon: Pencil, badge: listings.length || undefined },
    { id: "referrals", label: "Referrals", icon: KeyRound, badge: redemptions.length || 0 },
    { id: "account", label: "Account", icon: Settings },
  ];

  const startCreate = async () => {
    setCreating(true);
    const id = await createListing();
    setCreating(false);
    if (id) {
      setSection("listings");
      setEditingId(id);
    }
  };

  const ListingRow = ({ l, onEdit }: { l: ProfessionalListing; onEdit: () => void }) => {
    const { pct } = completeness(l, !!user?.verified);
    return (
      <li className="flex flex-wrap items-center justify-between gap-3 py-3">
        <div className="min-w-0">
          <p className="truncate font-medium">{l.headline || "(untitled listing)"}</p>
          <p className="text-xs text-muted-foreground">{l.location || "No location set"} · {pct}% complete</p>
        </div>
        <div className="flex items-center gap-2">
          <StatusBadge status={l.status} />
          {l.removalRequested && <span className="rounded-full bg-muted px-2 py-0.5 text-xs">Removal requested</span>}
          <Button size="sm" variant="outline" onClick={onEdit}>Edit</Button>
        </div>
      </li>
    );
  };

  return (
    <DashboardShell
      nav={nav}
      active={section}
      onChange={(id) => { setSection(id); setEditingId(null); }}
      heading={<h1 className="text-3xl font-semibold">Your practice</h1>}
    >
      {listings.some((l) => l.status === "pending") && <p className="rounded-lg bg-warning/15 p-4 text-sm">You have a listing awaiting admin approval. You'll get your own referral code on first approval.</p>}
      {listings.some((l) => l.status === "suspended") && <p className="rounded-lg bg-destructive/10 p-4 text-sm text-destructive">One of your listings is currently hidden from the directory. The admin team will be in touch.</p>}
      {listings.some((l) => l.removalRequested) && <p className="rounded-lg bg-muted p-4 text-sm">You've asked to remove a listing. An admin will process this shortly.</p>}

      {section === "overview" && (
        <>
          <div className="grid gap-4 sm:grid-cols-3">
            <StatCard label="Listings" value={`${listings.length}/${MAX_LISTINGS}`} />
            <StatCard label="Approved" value={listings.filter((l) => l.status === "approved").length} />
            <StatCard label="People vouched for" value={code ? `${code.usesCount}/${code.maxUses}` : "—"} hint={code ? `Code expires ${code.expiresAt}` : "Code issued on first approval"} />
          </div>
          <Panel title="Your listings" action={<Button size="sm" onClick={() => setSection("listings")}>Manage listings</Button>}>
            {listings.length === 0 ? (
              <div className="rounded-md border border-dashed p-4"><p className="font-medium">No listings yet</p><p className="mt-1 text-sm text-muted-foreground">Add your first listing to appear in the directory.</p></div>
            ) : (
              <ul className="divide-y">{listings.map((l) => <ListingRow key={l.id} l={l} onEdit={() => { setSection("listings"); setEditingId(l.id); }} />)}</ul>
            )}
          </Panel>
          <p className="text-sm text-muted-foreground">
            Looking for other professionals? <Link to="/dashboard" className="text-primary hover:underline">Manage your own subscription</Link> to browse and unlock contacts.
          </p>
        </>
      )}

      {section === "listings" && (
        editing ? (
          <Panel
            title={editing.headline ? "Edit listing" : "Create listing"}
            action={<Button variant="ghost" size="sm" onClick={() => setEditingId(null)}>← Back to listings</Button>}
          >
            <div className="mb-6">
              <div className="mb-2 h-2 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-primary transition-all" style={{ width: `${completeness(editing, !!user?.verified).pct}%` }} /></div>
              <p className="text-xs text-muted-foreground">{completeness(editing, !!user?.verified).pct}% complete</p>
            </div>
            <ListingForm key={editing.id} listing={editing} categories={db.categories} skills={db.skills} onSave={saveListing} />
            <div className="mt-6 border-t pt-4">
              {editing.removalRequested ? (
                <p className="text-sm font-medium">Removal requested — an admin will process this shortly.</p>
              ) : editing.status === "pending" && !db.redemptions.some((r) => r.newListingId === editing.id) ? (
                <Button
                  variant="destructive"
                  size="sm"
                  onClick={async () => { if (await deleteListing(editing.id)) { toast.success("Draft deleted"); setEditingId(null); } }}
                >
                  Delete draft
                </Button>
              ) : confirmRemoval === editing.id ? (
                <div className="flex gap-2">
                  <Button variant="destructive" size="sm" onClick={async () => { if (await requestRemoval(editing.id)) { toast.success("Removal requested"); setConfirmRemoval(null); } }}>Yes, request removal</Button>
                  <Button variant="ghost" size="sm" onClick={() => setConfirmRemoval(null)}>Cancel</Button>
                </div>
              ) : (
                <Button variant="outline" size="sm" onClick={() => setConfirmRemoval(editing.id)}>Request removal</Button>
              )}
            </div>
          </Panel>
        ) : (
          <Panel
            title={`My listings (${listings.length}/${MAX_LISTINGS})`}
            action={<Button size="sm" disabled={creating || listings.length >= MAX_LISTINGS} onClick={startCreate}>{creating ? "Adding…" : "Add listing"}</Button>}
          >
            {listings.length === 0 ? (
              <div className="rounded-md border border-dashed p-4"><p className="font-medium">No listings yet</p><p className="mt-1 text-sm text-muted-foreground">Add a listing to appear in the directory.</p></div>
            ) : (
              <ul className="divide-y">{listings.map((l) => <ListingRow key={l.id} l={l} onEdit={() => setEditingId(l.id)} />)}</ul>
            )}
            {listings.length >= MAX_LISTINGS && <p className="mt-3 text-xs text-muted-foreground">You've reached the limit of {MAX_LISTINGS} listings.</p>}
          </Panel>
        )
      )}

      {section === "referrals" && (
        <Panel title="Your referral code">
          {code ? (
            <>
              <div className="flex items-center gap-2">
                <code className="flex-1 rounded-lg bg-muted px-4 py-3 font-mono text-lg">{code.code}</code>
                <Button variant="outline" size="icon" aria-label="Copy code" onClick={() => { navigator.clipboard.writeText(code.code); toast.success("Copied"); }}><Copy className="size-4" /></Button>
              </div>
              <p className="mt-2 text-sm text-muted-foreground">{code.usesCount}/{code.maxUses} uses · expires {code.expiresAt}</p>
              <h3 className="mb-2 mt-6 text-sm font-semibold uppercase tracking-wider text-muted-foreground">People you vouched for</h3>
              {redemptions.length === 0 ? (
                <div className="rounded-md border border-dashed p-4">
                  <p className="font-medium">No referrals just yet</p>
                  <p className="mt-1 text-sm text-muted-foreground">Share your code with someone you can vouch for. New referrals will appear here.</p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead><tr className="text-left text-muted-foreground"><th className="py-2 font-medium">Name</th><th className="font-medium">Joined</th><th className="font-medium">Status</th></tr></thead>
                    <tbody className="divide-y">
                      {redemptions.map((r) => {
                        const l = db.listings.find((x) => x.id === r.newListingId);
                        const p = db.profiles.find((x) => x.id === l?.profileId);
                        return <tr key={r.id}><td className="py-2">{p?.fullName}</td><td>{r.redeemedAt}</td><td>{l && <StatusBadge status={l.status} />}</td></tr>;
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </>
          ) : <p className="text-sm text-muted-foreground">Your personal code will appear here once your first listing is approved.</p>}
        </Panel>
      )}

      {section === "account" && <AccountPanel />}
    </DashboardShell>
  );
}