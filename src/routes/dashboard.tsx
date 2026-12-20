import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { CreditCard, Flag, Settings } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { AccountPanel } from "@/components/AccountPanel";
import { DashboardShell, type NavItem } from "@/components/DashboardShell";
import { Gate, Panel, StatusBadge } from "@/components/Gate";
import { MockDataSkeleton, useMockDataLoading } from "@/components/MockDataSkeleton";
import { MONTHLY_SUBSCRIPTION_KES } from "@/lib/pricing";
import { useStore } from "@/lib/store";

export const Route = createFileRoute("/dashboard")({
  head: () => ({
    meta: [
      { title: "Member dashboard — Vouched" },
      { name: "description", content: "Manage your Vouched subscription." },
      { property: "og:title", content: "Member dashboard — Vouched" },
      { property: "og:description", content: "Manage your Vouched subscription." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  // Professionals browse the directory too, so they need subscription access here as well.
  component: () => <Gate role={["member", "professional"]}><MemberDash /></Gate>,
});

function MemberDash() {
  const { user, canSeeContact, setSubscribed, db } = useStore();
  const loading = useMockDataLoading();
  const [section, setSection] = useState("subscription");
  const [busy, setBusy] = useState(false);
  const myReports = db.reports.filter((r) => r.reporterProfileId === user?.id);
  if (loading) return <MockDataSkeleton variant="dashboard" />;

  const nav: NavItem[] = [
    { id: "subscription", label: "Subscription", icon: CreditCard },
    { id: "reports", label: "My reports", icon: Flag, badge: myReports.filter((r) => r.status === "open").length },
    { id: "account", label: "Account", icon: Settings },
  ];

  return (
    <DashboardShell nav={nav} active={section} onChange={setSection} heading={<h1 className="text-3xl font-semibold">Hi, {user?.fullName.split(" ")[0]}</h1>}>
      {section === "subscription" && (
        <Panel title="Subscription">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="font-semibold">{canSeeContact ? "Active — contacts unlocked" : "Free plan — contacts hidden"}</p>
              <p className="text-sm text-muted-foreground">KES {MONTHLY_SUBSCRIPTION_KES.toLocaleString("en-KE")} / month · cancel any time</p>
              {user?.role === "professional" && (
                <p className="mt-1 text-xs text-muted-foreground">Subscribing also lets you browse and contact other professionals in the directory.</p>
              )}
            </div>
            {/* TODO: replace with real payment checkout (e.g. M-Pesa) */}
            <Button
              variant={canSeeContact ? "outline" : "default"}
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                const next = !canSeeContact;
                if (await setSubscribed(next)) toast.success(next ? "Subscribed — contacts unlocked" : "Subscription cancelled");
                setBusy(false);
              }}
            >
              {canSeeContact ? "Cancel subscription" : "Subscribe"}
            </Button>
          </div>
          <Link to="/directory" className="mt-4 inline-block text-sm text-primary hover:underline">Go to directory →</Link>
        </Panel>
      )}

      {section === "reports" && (
        <Panel title="Your reports">
          {myReports.length === 0 ? (
            <div className="rounded-md border border-dashed p-4">
              <p className="font-medium">No reports filed</p>
              <p className="mt-1 text-sm text-muted-foreground">If a professional breaks the rules, use “Report this professional” on their profile.</p>
            </div>
          ) : (
            <ul className="divide-y">
              {myReports.map((r) => (
                <li key={r.id} className="flex items-center justify-between gap-3 py-3 text-sm">
                  <span>{r.listingHeadline || db.listings.find((l) => l.id === r.listingId)?.headline || "Listing"}: <span className="text-muted-foreground">{r.reason}</span></span>
                  <StatusBadge status={r.status} />
                </li>
              ))}
            </ul>
          )}
        </Panel>
      )}

      {section === "account" && <AccountPanel />}
    </DashboardShell>
  );
}