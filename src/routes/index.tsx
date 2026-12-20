import { createFileRoute, Link } from "@tanstack/react-router";
import { BadgeCheck, Eye, KeyRound, Search, ShieldCheck, Unlock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ListingCard } from "@/components/ListingCard";
import { MockDataSkeleton, useMockDataLoading } from "@/components/MockDataSkeleton";
import { MONTHLY_SUBSCRIPTION_KES } from "@/lib/pricing";
import { useStore } from "@/lib/store";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Vouched — professionals you can trust, by referral only" },
      { name: "description", content: "Browse vetted professionals for free. Subscribe to unlock contacts. Pros join only by referral." },
      { property: "og:title", content: "Vouched — referral-only professional directory" },
      { property: "og:description", content: "Browse free, subscribe to contact. Every professional was vouched for by a member." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

const steps = [
  { icon: Search, title: "Browse for free", text: "Explore skills, bios and experience with no account needed." },
  { icon: Unlock, title: "Subscribe to unlock", text: "Members see names, emails and phone numbers whenever they're ready to reach out." },
  { icon: BadgeCheck, title: "Hire with confidence", text: "Each professional joined through someone who vouched for their work." },
];

function Index() {
  const { db, authReady } = useStore();
  const loading = useMockDataLoading() || !authReady;
  const approved = db.listings.filter((l) => l.status === "approved");
  const featured = approved.slice(0, 3);
  const places = new Set(approved.map((l) => l.location).filter(Boolean)).size;
  if (loading) return <MockDataSkeleton variant="home" />;

  return (
    <>
      <section className="relative isolate grid gap-10 overflow-hidden rounded-[2rem] border border-border/70 px-5 py-10 sm:px-10 sm:py-16 md:grid-cols-[1.3fr_1fr] md:items-end md:px-12 md:py-20">
        <img src="/vouched-home-hero.webp" alt="" fetchPriority="high" width={1792} height={1008} className="absolute inset-0 -z-20 size-full object-cover" />
        <div className="absolute inset-0 -z-10 bg-background/70" aria-hidden="true" />
        <div>
          <p className="mb-4 text-sm font-semibold uppercase tracking-widest text-primary">Referral-only directory</p>
          <h1 className="text-4xl font-semibold leading-[1.05] sm:text-6xl">Every professional here was vouched for.</h1>
          <p className="mt-6 max-w-xl text-lg text-muted-foreground">
            Browse profiles for free. Subscribe to see names and contact details. Professionals can only join with a referral code from an existing member.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Button asChild size="lg"><Link to="/directory">Browse professionals</Link></Button>
            <Button asChild size="lg" variant="outline"><Link to="/signup">Become a member</Link></Button>
          </div>
          <Link to="/join" className="mt-5 inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:underline">
            <KeyRound className="size-4" /> Have a referral code? Join as a professional
          </Link>
        </div>
        <ul className="space-y-4 rounded-2xl border bg-card/90 p-6 shadow-sm backdrop-blur-md">
          {[
            { icon: Eye, t: "Free to browse", d: "Skills, bios, and experience are open to everyone." },
            { icon: ShieldCheck, t: "Paid contact access", d: "Subscribers unlock names, email, and phone." },
            { icon: KeyRound, t: "Referral-only pros", d: "A traceable record of who brought each pro in." },
          ].map(({ icon: I, t, d }) => (
            <li key={t} className="flex gap-4">
              <span className="grid size-10 shrink-0 place-items-center rounded-full bg-accent text-accent-foreground"><I className="size-5" /></span>
              <div><p className="font-semibold">{t}</p><p className="text-sm text-muted-foreground">{d}</p></div>
            </li>
          ))}
        </ul>
      </section>

      {/* live numbers from the database */}
      <section className="mt-8 grid grid-cols-3 divide-x rounded-2xl border bg-card">
        {[
          { v: approved.length, l: "Vouched professionals" },
          { v: places, l: "Locations covered" },
          { v: `KES ${MONTHLY_SUBSCRIPTION_KES.toLocaleString("en-KE")}`, l: "Per month to unlock contacts" },
        ].map((s) => (
          <div key={s.l} className="px-3 py-5 text-center sm:px-6">
            <p className="font-display text-2xl font-semibold text-primary sm:text-3xl">{s.v}</p>
            <p className="mt-1 text-xs text-muted-foreground sm:text-sm">{s.l}</p>
          </div>
        ))}
      </section>

      <section className="mt-16">
        <p className="text-sm font-semibold uppercase tracking-wider text-primary">How it works</p>
        <h2 className="mt-2 text-2xl font-semibold sm:text-3xl">Trust first, then the introduction</h2>
        <ol className="mt-8 grid gap-5 md:grid-cols-3">
          {steps.map(({ icon: I, title, text }, i) => (
            <li key={title} className="relative rounded-2xl border bg-card p-6">
              <span className="absolute right-5 top-4 font-display text-5xl font-semibold text-muted/80">{i + 1}</span>
              <span className="grid size-11 place-items-center rounded-full bg-accent text-accent-foreground"><I className="size-5" /></span>
              <h3 className="mt-4 text-lg font-semibold">{title}</h3>
              <p className="mt-1 text-sm text-muted-foreground">{text}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="mt-16">
        <div className="mb-6 flex items-end justify-between">
          <h2 className="text-2xl font-semibold">Recently vouched</h2>
          <Link to="/directory" className="text-sm font-medium text-primary hover:underline">See all →</Link>
        </div>
        {featured.length === 0 ? (
          <div className="rounded-2xl border border-dashed p-8 text-center">
            <p className="font-medium">No professionals listed yet</p>
            <p className="mt-1 text-sm text-muted-foreground">Approved listings will show up here.</p>
          </div>
        ) : (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{featured.map((l) => <ListingCard key={l.id} listing={l} />)}</div>
        )}
      </section>

      <section className="mt-16 grid gap-6 rounded-[2rem] bg-primary px-6 py-10 text-primary-foreground sm:px-12 md:grid-cols-[1.4fr_1fr] md:items-center">
        <div>
          <h2 className="text-2xl font-semibold text-primary-foreground sm:text-3xl">Know someone whose work you'd vouch for?</h2>
          <p className="mt-2 max-w-xl text-primary-foreground/80">Professionals join by referral only. Ask a member for their code, or become a member and bring in people you trust.</p>
        </div>
        <div className="flex flex-wrap gap-3 md:justify-end">
          <Button asChild size="lg" variant="secondary"><Link to="/join">I have a referral code</Link></Button>
          <Button asChild size="lg" variant="outline" className="border-primary-foreground/40 bg-transparent text-primary-foreground hover:bg-primary-foreground/10 hover:text-primary-foreground"><Link to="/for-professionals">Learn more</Link></Button>
        </div>
      </section>
    </>
  );
}