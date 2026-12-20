import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { ArrowLeft, Briefcase, ExternalLink, Flag, MapPin } from "lucide-react";
import { toast } from "sonner";
import { useStore } from "@/lib/store";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { ContactGate } from "@/components/ContactGate";
import { ListingCard } from "@/components/ListingCard";
import { MockDataSkeleton, useMockDataLoading } from "@/components/MockDataSkeleton";

export const Route = createFileRoute("/listing/$id")({
  head: () => ({
    meta: [
      { title: "Professional profile — Vouched" },
      { name: "description", content: "A referral-vetted professional on Vouched." },
      { property: "og:title", content: "Professional profile — Vouched" },
      { property: "og:description", content: "A referral-vetted professional on Vouched." },
      { property: "og:type", content: "profile" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: ListingPage,
});

function ListingPage() {
  const { id } = Route.useParams();
  const { db, user, authReady, addReport } = useStore();
  const loading = useMockDataLoading() || !authReady;
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const l = db.listings.find((x) => x.id === id);

  if (loading) return <MockDataSkeleton variant="listing" />;

  const isOwner = !!l && user?.id === l.profileId;
  const isAdmin = user?.role === "admin";
  if (!l || (l.status !== "approved" && !isOwner && !isAdmin)) {
    return (
      <div className="py-24 text-center">
        <h1 className="text-2xl font-semibold">Listing unavailable</h1>
        <p className="mt-2 text-muted-foreground">It may have been removed or isn't public yet.</p>
        <Link to="/directory" className="mt-4 inline-block text-primary hover:underline">Back to directory</Link>
      </div>
    );
  }

  const profile = db.profiles.find((p) => p.id === l.profileId);
  const cat = db.categories.find((c) => c.id === l.categoryId);
  const skills = l.skillIds.map((s) => db.skills.find((k) => k.id === s)?.name).filter((n): n is string => !!n);
  const related = db.listings.filter((x) => x.status === "approved" && x.id !== l.id && x.categoryId === l.categoryId).slice(0, 3);
  const canReport = !!user && !isAdmin && !isOwner && l.status === "approved";

  return (
    <div className="py-10">
      <Link to="/directory" className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="size-4" /> Directory</Link>

      {l.status !== "approved" && (
        <p className="mt-4 rounded-lg bg-warning/15 p-3 text-sm">
          {isOwner ? "This is a preview — your listing isn't public yet." : `This listing is ${l.status} and hidden from the public directory.`}
        </p>
      )}

      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_320px] lg:items-start">
        <article className="rounded-2xl border bg-card p-6 sm:p-10">
          <span className="rounded-full bg-accent px-3 py-1 text-xs font-semibold uppercase tracking-wider text-accent-foreground">{cat?.name ?? "General"}</span>
          <h1 className="mt-4 text-3xl font-semibold leading-tight sm:text-4xl">{l.headline || "Untitled listing"}</h1>
          <p className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted-foreground">
            <span className="inline-flex items-center gap-1.5"><MapPin className="size-4" />{l.location || "Location not set"}</span>
            <span className="inline-flex items-center gap-1.5"><Briefcase className="size-4" />{l.yearsExperience} years experience</span>
          </p>

          <h2 className="mt-8 text-sm font-semibold uppercase tracking-wider text-muted-foreground">About</h2>
          <p className="mt-2 whitespace-pre-line leading-relaxed">{l.bio || "No bio yet."}</p>

          {skills.length > 0 && (
            <>
              <h2 className="mt-8 text-sm font-semibold uppercase tracking-wider text-muted-foreground">Skills</h2>
              <div className="mt-3 flex flex-wrap gap-2">
                {skills.map((n) => <span key={n} className="rounded-full bg-secondary px-3 py-1 text-sm font-medium text-secondary-foreground">{n}</span>)}
              </div>
            </>
          )}

          {l.portfolioUrl && (
            <Button asChild variant="outline" className="mt-8">
              <a href={l.portfolioUrl} target="_blank" rel="noreferrer noopener">View portfolio <ExternalLink className="size-4" /></a>
            </Button>
          )}
        </article>

        <aside className="space-y-4 lg:sticky lg:top-24">
          <div className="rounded-2xl border bg-card p-5">
            <h2 className="text-lg font-semibold">Contact</h2>
            <p className="mb-4 mt-1 text-sm text-muted-foreground">Referral-vetted. Names and contact details are shown to subscribed members.</p>
            <ContactGate profile={profile} />
          </div>

          {canReport && (
            <Dialog open={open} onOpenChange={setOpen}>
              <DialogTrigger asChild>
                <Button variant="ghost" size="sm" className="w-full text-muted-foreground"><Flag className="size-4" /> Report this professional</Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Report this professional</DialogTitle>
                  <DialogDescription>Tell the admin team what happened. Reports are reviewed by a person.</DialogDescription>
                </DialogHeader>
                <Textarea placeholder="What happened?" value={reason} onChange={(e) => setReason(e.target.value)} rows={4} maxLength={500} />
                <DialogFooter>
                  <Button
                    disabled={reason.trim().length < 5 || busy}
                    onClick={async () => {
                      setBusy(true);
                      const ok = await addReport(l.id, reason.trim());
                      setBusy(false);
                      if (ok) { setReason(""); setOpen(false); toast.success("Report sent to the admin team"); }
                    }}
                  >
                    {busy ? "Sending…" : "Submit report"}
                  </Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>
          )}
          {!user && <p className="text-center text-xs text-muted-foreground"><Link to="/login" className="text-primary hover:underline">Log in</Link> to report a listing.</p>}
        </aside>
      </div>

      {related.length > 0 && (
        <section className="mt-14">
          <h2 className="mb-5 text-2xl font-semibold">More in {cat?.name}</h2>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{related.map((x) => <ListingCard key={x.id} listing={x} />)}</div>
        </section>
      )}
    </div>
  );
}