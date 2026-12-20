import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { Search, SearchX, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ListingCard } from "@/components/ListingCard";
import { MockDataSkeleton, useMockDataLoading } from "@/components/MockDataSkeleton";
import { useStore } from "@/lib/store";

export const Route = createFileRoute("/directory")({
  head: () => ({
    meta: [
      { title: "Directory — Vouched" },
      { name: "description", content: "Search referral-vetted professionals by category and skill." },
      { property: "og:title", content: "Professional directory — Vouched" },
      { property: "og:description", content: "Search referral-vetted professionals by category and skill." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Directory,
});

type Sort = "newest" | "experience" | "az";

function Directory() {
  const { db, authReady } = useStore();
  const [q, setQ] = useState("");
  const [cat, setCat] = useState("");
  const [skill, setSkill] = useState("");
  const [sort, setSort] = useState<Sort>("newest");
  const loading = useMockDataLoading() || !authReady;

  const approved = db.listings.filter((l) => l.status === "approved");
  const results = approved
    .filter((l) => {
      if (cat && l.categoryId !== cat) return false;
      if (skill && !l.skillIds.includes(skill)) return false;
      const text = `${l.headline} ${l.bio} ${l.location}`.toLowerCase();
      return !q || text.includes(q.toLowerCase());
    })
    .sort((a, b) => (sort === "experience" ? b.yearsExperience - a.yearsExperience : sort === "az" ? a.headline.localeCompare(b.headline) : 0));
  const skills = db.skills.filter((s) => !cat || s.categoryId === cat);
  const filtersActive = !!(q || cat || skill);
  const clear = () => { setQ(""); setCat(""); setSkill(""); };
  const sel = "h-10 rounded-md border bg-card px-3 text-sm";
  if (loading) return <MockDataSkeleton variant="directory" />;

  const chip = (active: boolean) =>
    `shrink-0 rounded-full border px-3.5 py-1.5 text-sm font-medium transition-colors ${active ? "border-primary bg-primary text-primary-foreground" : "bg-card text-muted-foreground hover:bg-muted hover:text-foreground"}`;

  return (
    <div className="py-10">
      <h1 className="text-3xl font-semibold sm:text-4xl">Directory</h1>
      <p className="mt-2 text-muted-foreground">
        {filtersActive ? `${results.length} of ${approved.length}` : approved.length} vouched professionals
      </p>

      <div className="mt-6 grid gap-3 sm:grid-cols-[1fr_auto_auto]">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input className="h-10 bg-card pl-9" placeholder="Search headline, bio, location" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <select aria-label="Skill" className={sel} value={skill} onChange={(e) => setSkill(e.target.value)}>
          <option value="">All skills</option>
          {skills.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
        </select>
        <select aria-label="Sort" className={sel} value={sort} onChange={(e) => setSort(e.target.value as Sort)}>
          <option value="newest">Newest first</option>
          <option value="experience">Most experienced</option>
          <option value="az">A–Z</option>
        </select>
      </div>

      <div className="-mx-1 mt-4 flex gap-2 overflow-x-auto px-1 pb-1">
        <button type="button" className={chip(!cat)} onClick={() => { setCat(""); setSkill(""); }}>All <span className="opacity-70">({approved.length})</span></button>
        {db.categories.map((c) => (
          <button key={c.id} type="button" className={chip(cat === c.id)} onClick={() => { setCat(c.id); setSkill(""); }}>
            {c.name} <span className="opacity-70">({approved.filter((l) => l.categoryId === c.id).length})</span>
          </button>
        ))}
      </div>

      {filtersActive && (
        <div className="mt-3 flex flex-wrap items-center gap-2 text-sm">
          {q && <span className="inline-flex items-center gap-1 rounded-full bg-accent px-3 py-1 text-accent-foreground">“{q}” <button type="button" aria-label="Clear search" onClick={() => setQ("")}><X className="size-3.5" /></button></span>}
          {skill && <span className="inline-flex items-center gap-1 rounded-full bg-accent px-3 py-1 text-accent-foreground">{db.skills.find((s) => s.id === skill)?.name} <button type="button" aria-label="Clear skill" onClick={() => setSkill("")}><X className="size-3.5" /></button></span>}
          <button type="button" onClick={clear} className="text-muted-foreground underline-offset-2 hover:text-foreground hover:underline">Clear all</button>
        </div>
      )}

      <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {results.map((l) => <ListingCard key={l.id} listing={l} />)}
      </div>

      {results.length === 0 && (
        <div className="mt-10 border-t py-12 text-center">
          <SearchX className="mx-auto size-8 text-muted-foreground" aria-hidden="true" />
          <h2 className="mt-4 text-xl font-semibold">{approved.length === 0 ? "No professionals listed yet" : "No professionals match those filters"}</h2>
          <p className="mt-2 text-sm text-muted-foreground">{approved.length === 0 ? "Approved listings will appear here." : "Try a different search, category, or skill."}</p>
          {filtersActive && <Button className="mt-5" variant="outline" onClick={clear}>Clear filters</Button>}
        </div>
      )}
    </div>
  );
}