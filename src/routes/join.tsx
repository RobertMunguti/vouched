import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { InputOTP, InputOTPGroup, InputOTPSlot } from "@/components/ui/input-otp";
import { AuthCard, Field } from "@/components/AuthCard";
import { MockDataSkeleton, useMockDataLoading } from "@/components/MockDataSkeleton";
import { useStore } from "@/lib/store";

export const Route = createFileRoute("/join")({
  head: () => ({
    meta: [
      { title: "Join as a professional — Vouched" },
      { name: "description", content: "Professionals join Vouched by referral code only." },
      { property: "og:title", content: "Join as a professional — Vouched" },
      { property: "og:description", content: "Got a referral code? List your services on Vouched." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Join,
});

function Join() {
  const { signUpProfessional, verifyPhone } = useStore();
  const navigate = useNavigate();
  const [f, setF] = useState({ name: "", email: "", phone: "", password: "", code: "" });
  const [codeError, setCodeError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [registered, setRegistered] = useState(false);
  const [otp, setOtp] = useState("");
  const [otpError, setOtpError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const loading = useMockDataLoading();
  if (loading) return <MockDataSkeleton variant="auth" />;

  if (registered) {
    return (
      <AuthCard title="Verify your phone" subtitle={`We sent a 6-digit code to ${f.phone}. (Prototype: any 6 digits work.)`}>
        <div className="flex flex-col items-center gap-6">
          <InputOTP maxLength={6} value={otp} onChange={(v) => { setOtp(v); setOtpError(null); }}>
            <InputOTPGroup>{[0, 1, 2, 3, 4, 5].map((i) => <InputOTPSlot key={i} index={i} />)}</InputOTPGroup>
          </InputOTP>
          {otpError && <p className="text-sm text-destructive">{otpError}</p>}
          <Button
            className="w-full"
            disabled={otp.length !== 6 || busy}
            onClick={async () => {
              setBusy(true);
              try {
                // TODO: replace with real OTP verification
                await verifyPhone(otp);
                navigate({ to: "/pro" });
              } catch (err) {
                setOtpError(err instanceof Error ? err.message : "Verification failed.");
              } finally {
                setBusy(false);
              }
            }}
          >
            {busy ? "Verifying…" : "Verify & continue"}
          </Button>
        </div>
      </AuthCard>
    );
  }

  return (
    <AuthCard title="Join as a professional" subtitle="You'll need a referral code from an existing member.">
      <form
        className="space-y-4"
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          setCodeError(null);
          setFormError(null);
          try {
            // Server validates the referral code and creates the account (pending approval)
            await signUpProfessional({
              fullName: f.name.trim(),
              email: f.email.trim(),
              phone: f.phone.trim(),
              password: f.password,
              referralCode: f.code.trim(),
            });
            setRegistered(true);
          } catch (err) {
            const msg = err instanceof Error ? err.message : "Sign-up failed.";
            if (/referral/i.test(msg)) setCodeError(msg);
            else setFormError(msg);
          } finally {
            setBusy(false);
          }
        }}
      >
        <Field label="Full name"><Input required value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
        <Field label="Email"><Input type="email" required value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></Field>
        <Field label="Phone"><Input type="tel" required value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} /></Field>
        <Field label="Password"><Input type="password" minLength={8} required value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} /></Field>
        <Field label="Referral code" error={codeError}>
          <Input className="font-mono uppercase" placeholder="e.g. WANJIRU-7Q2X" value={f.code} aria-invalid={!!codeError} onChange={(e) => { setF({ ...f, code: e.target.value }); setCodeError(null); }} />
        </Field>
        {formError && <p className="text-sm text-destructive">{formError}</p>}
        <Button className="w-full" type="submit" disabled={busy}>{busy ? "Checking…" : "Continue"}</Button>
      </form>
    </AuthCard>
  );
}