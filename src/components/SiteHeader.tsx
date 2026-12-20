import { Link, useNavigate } from "@tanstack/react-router";
import { Initials } from "@/components/DashboardShell";
import { Button } from "@/components/ui/button";
import { useStore } from "@/lib/store";

const navLink = "rounded-full px-3 py-1.5 transition-colors hover:bg-muted hover:text-foreground";
const navActive = { className: "bg-accent text-accent-foreground hover:bg-accent" };

export function SiteHeader() {
  const { user, logout } = useStore();
  const navigate = useNavigate();
  const dash = user?.role === "admin" ? "/admin" : user?.role === "professional" ? "/pro" : "/dashboard";

  return (
    <header className="sticky top-0 z-30 border-b bg-background/85 backdrop-blur-md">
      <div className="mx-auto flex max-w-6xl items-center gap-2 px-3 py-3 sm:gap-3 sm:px-6">
        <Link to="/" className="shrink-0 font-display text-xl font-semibold text-primary">
          Vouched<span className="text-foreground">.</span>
        </Link>
        <nav className="ml-1 flex min-w-0 gap-1 overflow-x-auto whitespace-nowrap text-xs text-muted-foreground sm:ml-4 sm:text-sm">
          <Link to="/directory" className={navLink} activeProps={navActive}>Directory</Link>
          <Link to="/for-professionals" className={navLink} activeProps={navActive}>For professionals</Link>
        </nav>
        <div className="ml-auto flex shrink-0 items-center gap-1 sm:gap-2">
          {user ? (
            <>
              <Button asChild variant="outline" size="sm" className="gap-2 pl-1.5">
                <Link to={dash}>
                  <Initials name={user.fullName} className="size-6 text-[10px]" />
                  <span className="hidden sm:inline">Dashboard</span>
                  <span className="sm:hidden">Account</span>
                </Link>
              </Button>
              <Button variant="ghost" size="sm" onClick={async () => { await logout(); navigate({ to: "/" }); }}>Log out</Button>
            </>
          ) : (
            <>
              <Button asChild variant="ghost" size="sm"><Link to="/login">Log in</Link></Button>
              <Button asChild size="sm"><Link to="/signup">Join</Link></Button>
            </>
          )}
        </div>
      </div>
    </header>
  );
}