import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, ChevronDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useStore } from "@/lib/store";

export const Route = createFileRoute("/for-professionals")({
  head: () => ({
    meta: [
      { title: "For professionals — Vouched" },
      { name: "description", content: "Learn how Vouched's referral-only professional directory works and what being listed involves." },
      { property: "og:title", content: "For professionals — Vouched" },
      { property: "og:description", content: "A referral-led directory for professionals whose work can be vouched for." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ForProfessionals,
});

const steps = [
  { t: "Get a referral code", d: "A Vouched member who knows your work shares their code with you." },
  { t: "Create your account", d: "Sign up with the code, then confirm your phone with a 6-digit code." },
  { t: "Build your listing", d: "Add your headline, bio, skills, location and portfolio link." },
  { t: "Get approved", d: "The admin team reviews your listing. Once approved you appear in the directory and get your own code to vouch for others." },
];

const faqs = [
  { q: "How do I get a referral code?", a: "Ask a Vouched member who knows your work to share their referral code with you." },
  { q: "What happens if I’m reported?", a: "The admin team reviews reports. If a concern is confirmed, your listing may be suspended while it is addressed." },
  { q: "Can I leave the directory?", a: "Yes. You can request removal of your listing at any time from your dashboard." },
  { q: "Does it cost anything to be listed?", a: "No. Clients pay a subscription to unlock contact details; professionals are listed for free." },
];

function ForProfessionals() {
  const { user } = useStore();
  const isPro = user?.role === "professional";
  return (
    <div className="py-10 sm:py-14">
      <section className="max-w-3xl border-b pb-10 sm:pb-12">
        <p className="text-sm font-semibold uppercase tracking-wider text-primary">For professionals</p>
        <h1 className="mt-3 text-4xl font-semibold leading-tight sm:text-5xl">Your work, vouched for.</h1>
        <p className="mt-5 max-w-2xl text-lg text-muted-foreground">
          Vouched is a referral-only directory. Members invite people whose work they know, giving clients a clearer starting point and professionals a network built on trust.
        </p>
        <Button asChild size="lg" className="mt-7">
          {isPro ? <Link to="/pro">Go to your dashboard <ArrowRight className="size-4" /></Link> : <Link to="/join">Have a referral code? Join <ArrowRight className="size-4" /></Link>}
        </Button>
      </section>

      <section className="grid gap-10 border-b py-10 sm:py-12 md:grid-cols-2">
        <div>
          <h2 className="text-2xl font-semibold">Why referral-only?</h2>
          <p className="mt-3 leading-relaxed text-muted-foreground">
            A referral connects each listing to someone willing to vouch for the professional. That shared context helps keep the directory accountable and useful to people looking for skilled help.
          </p>
        </div>
        <div>
          <h2 className="text-2xl font-semibold">What being listed involves</h2>
          <ul className="mt-4 space-y-3 text-muted-foreground">
            <li className="border-l-2 border-primary/40 pl-4">Keep your profile, skills, and portfolio accurate and current.</li>
            <li className="border-l-2 border-primary/40 pl-4">Communicate respectfully and follow through on agreed work.</li>
            <li className="border-l-2 border-primary/40 pl-4">Treat reports as a chance to clarify concerns and maintain trust.</li>
          </ul>
        </div>
      </section>

      <section className="border-b py-10 sm:py-12">
        <h2 className="text-2xl font-semibold">How joining works</h2>
        <ol className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {steps.map((s, i) => (
            <li key={s.t} className="rounded-2xl border bg-card p-5">
              <span className="grid size-9 place-items-center rounded-full bg-primary font-display text-sm font-semibold text-primary-foreground">{i + 1}</span>
              <h3 className="mt-4 font-semibold">{s.t}</h3>
              <p className="mt-1 text-sm text-muted-foreground">{s.d}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="max-w-3xl py-10 sm:py-12">
        <h2 className="text-2xl font-semibold">Common questions</h2>
        <div className="mt-4">
          {faqs.map((f) => (
            <details key={f.q} className="group border-b py-4">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-semibold">
                {f.q}
                <ChevronDown className="size-4 shrink-0 transition-transform group-open:rotate-180" aria-hidden="true" />
              </summary>
              <p className="mt-3 pr-8 leading-relaxed text-muted-foreground">{f.a}</p>
            </details>
          ))}
        </div>
      </section>

      {!isPro && (
        <section className="rounded-[2rem] bg-primary px-6 py-10 text-center text-primary-foreground sm:px-12">
          <h2 className="text-2xl font-semibold text-primary-foreground">Ready when you have a code</h2>
          <p className="mx-auto mt-2 max-w-lg text-primary-foreground/80">Joining takes a few minutes. Your listing goes live once the admin team approves it.</p>
          <Button asChild size="lg" variant="secondary" className="mt-6"><Link to="/join">Join with a referral code</Link></Button>
        </section>
      )}
    </div>
  );
}