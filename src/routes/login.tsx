import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { AuthCard, Field } from "@/components/AuthCard";
import { MockDataSkeleton, useMockDataLoading } from "@/components/MockDataSkeleton";
import { useStore } from "@/lib/store";

export const Route = createFileRoute("/login")({
  head: () => ({
    meta: [
      { title: "Log in — Vouched" },
      { name: "description", content: "Log in to your Vouched account." },
      { property: "og:title", content: "Log in — Vouched" },
      { property: "og:description", content: "Log in to your Vouched account." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Login,
});

function Login() {
  const { login } = useStore();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const loading = useMockDataLoading();
  if (loading) return <MockDataSkeleton variant="auth" />;

  return (
    <AuthCard title="Welcome back" subtitle={<>Demo accounts: member@vouched.test, wanjiru@example.com, admin@vouched.test (password: <span className="font-mono">password</span>)</>}>
      <form
        className="space-y-4"
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          setError(null);
          try {
            const p = await login(email, password);
            navigate({ to: p.role === "admin" ? "/admin" : p.role === "professional" ? "/pro" : "/dashboard" });
          } catch (err) {
            setError(err instanceof Error ? err.message : "Login failed.");
          } finally {
            setBusy(false);
          }
        }}
      >
        <Field label="Email"><Input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} /></Field>
        <Field label="Password" error={error}><Input type="password" required value={password} onChange={(e) => setPassword(e.target.value)} /></Field>
        <Button className="w-full" type="submit" disabled={busy}>{busy ? "Logging in…" : "Log in"}</Button>
        <p className="text-center text-sm text-muted-foreground">New here? <Link to="/signup" className="text-primary hover:underline">Create a member account</Link></p>
      </form>
    </AuthCard>
  );
}