import { useState, type ReactNode } from "react";
import { BadgeCheck } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field } from "@/components/AuthCard";
import { DashboardShell, Initials } from "@/components/DashboardShell";
import { Panel } from "@/components/Gate";
import { useStore } from "@/lib/store";

/** Profile + password settings, shared by every role. `extra` is for role-specific panels (e.g. danger zone). */
export function AccountPanel({ extra }: { extra?: ReactNode }) {
  const { user, updateProfile, changePassword } = useStore();
  const [p, setP] = useState({ fullName: user?.fullName ?? "", phone: user?.phone ?? "" });
  const [pw, setPw] = useState({ current: "", next: "", confirm: "" });
  const [pwError, setPwError] = useState<string | null>(null);
  const [busy, setBusy] = useState<"profile" | "password" | null>(null);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-4 rounded-2xl border bg-card p-5 sm:p-6">
        <Initials name={user?.fullName ?? ""} className="size-14 text-lg" />
        <div className="min-w-0 flex-1">
          <p className="truncate text-lg font-semibold">{user?.fullName}</p>
          <p className="flex flex-wrap items-center gap-x-2 text-sm capitalize text-muted-foreground">
            {user?.role}
            {user?.verified && <span className="inline-flex items-center gap-1 normal-case text-success"><BadgeCheck className="size-3.5" /> Verified</span>}
          </p>
        </div>
        {user?.createdAt && <p className="text-xs text-muted-foreground">Member since {new Date(user.createdAt).toLocaleDateString()}</p>}
      </div>

      <Panel title="Profile">
        <form
          className="grid gap-4 sm:grid-cols-2"
          onSubmit={async (e) => {
            e.preventDefault();
            setBusy("profile");
            if (await updateProfile({ fullName: p.fullName.trim(), phone: p.phone.trim() })) toast.success("Profile updated");
            setBusy(null);
          }}
        >
          <Field label="Full name"><Input required value={p.fullName} onChange={(e) => setP({ ...p, fullName: e.target.value })} /></Field>
          <Field label="Email"><Input value={user?.email ?? ""} disabled readOnly /></Field>
          <Field label="Phone"><Input type="tel" required={user?.role === "professional"} value={p.phone} onChange={(e) => setP({ ...p, phone: e.target.value })} /></Field>
          <div className="flex items-end"><Button type="submit" disabled={busy === "profile"}>{busy === "profile" ? "Saving…" : "Save profile"}</Button></div>
        </form>
      </Panel>

      <Panel title="Password">
        <form
          className="grid gap-4 sm:grid-cols-3"
          onSubmit={async (e) => {
            e.preventDefault();
            setPwError(null);
            if (pw.next !== pw.confirm) { setPwError("New passwords don't match."); return; }
            setBusy("password");
            if (await changePassword(pw.current, pw.next)) {
              toast.success("Password changed");
              setPw({ current: "", next: "", confirm: "" });
            }
            setBusy(null);
          }}
        >
          <Field label="Current password"><Input type="password" required value={pw.current} onChange={(e) => setPw({ ...pw, current: e.target.value })} /></Field>
          <Field label="New password"><Input type="password" minLength={8} required value={pw.next} onChange={(e) => setPw({ ...pw, next: e.target.value })} /></Field>
          <Field label="Confirm new password" error={pwError}><Input type="password" minLength={8} required value={pw.confirm} onChange={(e) => setPw({ ...pw, confirm: e.target.value })} /></Field>
          <div className="sm:col-span-3"><Button type="submit" disabled={busy === "password"}>{busy === "password" ? "Updating…" : "Change password"}</Button></div>
        </form>
      </Panel>

      {extra}
    </div>
  );
}