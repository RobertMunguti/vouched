import { Link } from "@tanstack/react-router";
import { Briefcase, MapPin } from "lucide-react";
import { useStore } from "@/lib/store";
import type { ProfessionalListing } from "@/lib/types";
import { ContactGate } from "./ContactGate";

export function ListingCard({ listing }: { listing: ProfessionalListing }) {
  const { db } = useStore();
  const cat = db.categories.find((c) => c.id === listing.categoryId);
  const profile = db.profiles.find((p) => p.id === listing.profileId);
  const skills = listing.skillIds.map((s) => db.skills.find((k) => k.id === s)?.name).filter((n): n is string => !!n);
  const shown = skills.slice(0, 3);
  const extra = skills.length - shown.length;

  return (
    <article className="group relative flex flex-col gap-4 rounded-2xl border bg-card p-5 transition-all duration-200 hover:-translate-y-0.5 hover:border-primary/30 hover:shadow-lg">
      <div className="flex items-center justify-between gap-2 text-xs">
        <span className="rounded-full bg-accent px-2.5 py-1 font-semibold uppercase tracking-wider text-accent-foreground">{cat?.name ?? "General"}</span>
        <span className="inline-flex items-center gap-1 text-muted-foreground"><MapPin className="size-3.5" />{listing.location || "—"}</span>
      </div>

      <div>
        {/* the link stretches over the whole card; the contact area below sits above it */}
        <Link to="/listing/$id" params={{ id: listing.id }} className="after:absolute after:inset-0 after:content-['']">
          <h3 className="text-lg font-semibold leading-snug transition-colors group-hover:text-primary">{listing.headline}</h3>
        </Link>
        <p className="mt-1.5 line-clamp-2 text-sm text-muted-foreground">{listing.bio}</p>
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        {shown.map((n) => <span key={n} className="rounded-full bg-secondary px-2.5 py-1 text-xs font-medium text-secondary-foreground">{n}</span>)}
        {extra > 0 && <span className="rounded-full px-1.5 text-xs text-muted-foreground">+{extra} more</span>}
        <span className="ml-auto inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs text-muted-foreground"><Briefcase className="size-3" />{listing.yearsExperience} yrs</span>
      </div>

      <div className="relative z-10 mt-auto border-t pt-4"><ContactGate profile={profile} compact /></div>
    </article>
  );
}