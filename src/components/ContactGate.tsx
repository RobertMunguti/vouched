import { Link } from "@tanstack/react-router";
import { Lock, Mail, Phone } from "lucide-react";
import { useStore } from "@/lib/store";
import type { Profile } from "@/lib/types";
import { Button } from "@/components/ui/button";

/** Renders name + contact, or a blurred placeholder. Gating logic lives in lib/rules.ts → canSeeContact. */
export function ContactGate({ profile, compact = false }: { profile?: Profile | undefined; compact?: boolean }) {
  const { canSeeContact, user } = useStore();
  if (!profile) return null;

  if (canSeeContact) {
    return (
      <div className="space-y-1">
        <p className="font-display text-lg font-semibold">{profile.fullName}</p>
        <div className={`flex ${compact ? "flex-col gap-1" : "flex-wrap gap-4"} text-sm`}>
          <a href={`mailto:${profile.email}`} className="inline-flex items-center gap-1.5 text-primary hover:underline"><Mail className="size-4" />{profile.email}</a>
          <a href={`tel:${profile.phone}`} className="inline-flex items-center gap-1.5 text-primary hover:underline"><Phone className="size-4" />{profile.phone}</a>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-2">
      <div aria-hidden className="blur-contact space-y-1">
        <p className="font-display text-lg font-semibold">Hidden Name</p>
        <p className="text-sm text-muted-foreground">name@hidden.com · +000 000 000</p>
      </div>
      <Button asChild size="sm" variant="secondary">
        <Link to={user ? "/dashboard" : "/signup"}><Lock className="size-3.5" /> Subscribe to unlock</Link>
      </Button>
    </div>
  );
}
