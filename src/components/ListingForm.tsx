import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Field } from "@/components/AuthCard";
import type { Category, ProfessionalListing, Skill } from "@/lib/types";
import type { ListingPatch } from "@/lib/store";

/** Headline/bio/skills form for one listing. Render with key={listing.id} so switching listings resets the form. */
export function ListingForm({
  listing, categories, skills, onSave,
}: {
  listing: ProfessionalListing;
  categories: Category[];
  skills: Skill[];
  onSave: (id: string, patch: ListingPatch) => Promise<boolean>;
}) {
  const [f, setF] = useState({
    headline: listing.headline,
    bio: listing.bio,
    location: listing.location,
    yearsExperience: listing.yearsExperience,
    portfolioUrl: listing.portfolioUrl,
    categoryId: listing.categoryId || categories[0]?.id || "",
    skillIds: listing.skillIds,
  });
  const [saving, setSaving] = useState(false);
  const catSkills = skills.filter((s) => s.categoryId === f.categoryId);

  return (
    <form
      className="space-y-4"
      onSubmit={async (e) => {
        e.preventDefault();
        setSaving(true);
        if (await onSave(listing.id, f)) toast.success("Listing saved");
        setSaving(false);
      }}
    >
      <Field label="Headline"><Input required maxLength={160} value={f.headline} onChange={(e) => setF({ ...f, headline: e.target.value })} /></Field>
      <Field label="Bio"><Textarea rows={5} required maxLength={2000} value={f.bio} onChange={(e) => setF({ ...f, bio: e.target.value })} /></Field>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Location"><Input required value={f.location} onChange={(e) => setF({ ...f, location: e.target.value })} /></Field>
        <Field label="Years experience"><Input type="number" min={0} max={70} value={f.yearsExperience} onChange={(e) => setF({ ...f, yearsExperience: Number(e.target.value) })} /></Field>
      </div>
      <Field label="Portfolio URL"><Input type="url" placeholder="https://" value={f.portfolioUrl} onChange={(e) => setF({ ...f, portfolioUrl: e.target.value })} /></Field>
      <Field label="Category">
        <select
          className="h-9 w-full rounded-md border bg-card px-3 text-sm"
          value={f.categoryId}
          onChange={(e) => {
            const categoryId = e.target.value;
            const allowed = new Set(skills.filter((s) => s.categoryId === categoryId).map((s) => s.id));
            setF({ ...f, categoryId, skillIds: f.skillIds.filter((id) => allowed.has(id)) });
          }}
        >
          {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
      </Field>
      <div>
        <span className="text-sm font-medium">Skills</span>
        <div className="mt-2 flex flex-wrap gap-2">
          {catSkills.map((s) => {
            const on = f.skillIds.includes(s.id);
            return (
              <button type="button" key={s.id} onClick={() => setF({ ...f, skillIds: on ? f.skillIds.filter((x) => x !== s.id) : [...f.skillIds, s.id] })}
                className={`rounded-full border px-3 py-1 text-xs font-medium transition-colors ${on ? "border-primary bg-primary text-primary-foreground" : "bg-card hover:bg-muted"}`}>
                {s.name}
              </button>
            );
          })}
        </div>
        <p className="mt-2 text-xs text-muted-foreground">Skills belong to the category you pick.</p>
      </div>
      <Button type="submit" disabled={saving}>{saving ? "Saving…" : "Save listing"}</Button>
    </form>
  );
}