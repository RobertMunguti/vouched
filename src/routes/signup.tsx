import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { AuthCard, Field } from "@/components/AuthCard";
import { MockDataSkeleton, useMockDataLoading } from "@/components/MockDataSkeleton";
import { MONTHLY_SUBSCRIPTION_KES } from "@/lib/pricing";
import { useStore } from "@/lib/store";

export const Route = createFileRoute("/signup")({
  head: () => ({
    meta: [
      { title: "Become a member — Vouched" },
      { name: "description", content: "Create a free member account to browse and unlock trusted professionals." },
      { property: "og:title", content: "Become a member — Vouched" },
      { property: "og:description", content: "Create a free member account on Vouched." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Signup,
});

function Signup() {
  const { signUpMember } = useStore();
  const navigate = useNavigate();
  const [f, setF] = useState({ name: "", email: "", password: "" });
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const loading = useMockDataLoading();
  if (loading) return <MockDataSkeleton variant="auth" />;

  return (
    <AuthCard title="Become a member" subtitle={`Browse free. Subscribe for KES ${MONTHLY_SUBSCRIPTION_KES.toLocaleString("en-KE")}/month to unlock professional contacts.`}>
      <form
        className="space-y-4"
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          setError(null);
          try {
            await signUpMember({ fullName: f.name.trim(), email: f.email.trim(), password: f.password });
            navigate({ to: "/dashboard" });
          } catch (err) {
            setError(err instanceof Error ? err.message : "Sign-up failed.");
          } finally {
            setBusy(false);
          }
        }}
      >
        <Field label="Full name"><Input required value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
        <Field label="Email" error={error}><Input type="email" required value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></Field>
        <Field label="Password"><Input type="password" minLength={8} required value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} /></Field>
        <Button className="w-full" type="submit" disabled={busy}>{busy ? "Creating account…" : "Create account"}</Button>
        <p className="text-center text-sm text-muted-foreground">
          Professional? <Link to="/join" className="text-primary hover:underline">Join with a referral code</Link>
        </p>
      </form>
    </AuthCard>
  );
}