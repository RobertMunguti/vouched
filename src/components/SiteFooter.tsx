import { Link } from "@tanstack/react-router";

export function SiteFooter() {
  const link = "text-muted-foreground transition-colors hover:text-foreground";
  return (
    <footer className="mt-20 border-t bg-card/50">
      <div className="mx-auto grid max-w-6xl gap-8 px-4 py-10 sm:grid-cols-[1.4fr_1fr_1fr] sm:px-6">
        <div>
          <p className="font-display text-xl font-semibold text-primary">Vouched<span className="text-foreground">.</span></p>
          <p className="mt-2 max-w-xs text-sm text-muted-foreground">A referral-only directory. Every professional here was vouched for by someone who knows their work.</p>
        </div>
        <nav className="space-y-2 text-sm">
          <p className="font-semibold">Explore</p>
          <Link to="/directory" className={`block ${link}`}>Directory</Link>
          <Link to="/for-professionals" className={`block ${link}`}>For professionals</Link>
          <Link to="/signup" className={`block ${link}`}>Become a member</Link>
        </nav>
        <nav className="space-y-2 text-sm">
          <p className="font-semibold">Professionals</p>
          <Link to="/join" className={`block ${link}`}>Join with a referral code</Link>
          <Link to="/login" className={`block ${link}`}>Log in</Link>
        </nav>
      </div>
      <div className="border-t py-4 text-center text-xs text-muted-foreground">© {new Date().getFullYear()} Vouched. All rights reserved.</div>
    </footer>
  );
}