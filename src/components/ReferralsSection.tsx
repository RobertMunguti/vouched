import { useState } from "react";
import { ArrowLeft, ChevronDown, ChevronRight, Copy, Dices, KeyRound, Plus } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Initials, StatCard } from "@/components/DashboardShell";
import { Panel, StatusBadge } from "@/components/Gate";
import { useStore } from "@/lib/store";
import type { MockDb, ReferralCode } from "@/lib/types";

/* ---------- helpers ---------- */

type CodeState = "active" | "inactive" | "expired" | "full";

function codeState(c: ReferralCode, now = new Date()): CodeState {
  if (!c.active) return "inactive";
  if (c.expiresAt && new Date(c.expiresAt + "T23:59:59") < now) return "expired";
  if (c.usesCount >= c.maxUses) return "full";
  return "active";
}

const stateStyle: Record<CodeState, string> = {
  active: "bg-success/15 text-success",
  inactive: "bg-muted text-muted-foreground",
  expired: "bg-destructive/15 text-destructive",
  full: "bg-warning/20 text-foreground",
};

const StateBadge = ({ s }: { s: CodeState }) => (
  <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize ${stateStyle[s]}`}>{s}</span>
);

const randomCode = () => `VOUCH-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
const nameOf = (db: MockDb, profileId: string | null) => (profileId ? db.profiles.find((p) => p.id === profileId)?.fullName ?? "Unknown" : "Admin");
const ownCodeOf = (db: MockDb, profileId: string) => db.referralCodes.find((c) => c.ownerProfileId === profileId);

function expiryText(iso: string): string {
  if (!iso) return "Never expires";
  const d = Math.ceil((new Date(iso + "T23:59:59").getTime() - Date.now()) / 86_400_000);
  if (d < 0) return `Expired ${-d} day${d === -1 ? "" : "s"} ago`;
  if (d === 0) return "Expires today";
  return `${d} day${d === 1 ? "" : "s"} left`;
}

/** Everyone who joined below this profile (their redemptions, and theirs, and so on). */
function descendants(db: MockDb, profileId: string, depth = 0): number {
  if (depth > 6) return 0;
  const codeIds = db.referralCodes.filter((c) => c.ownerProfileId === profileId).map((c) => c.id);
  return db.redemptions
    .filter((r) => codeIds.includes(r.referralCodeId))
    .reduce((n, r) => {
      const l = db.listings.find((x) => x.id === r.newListingId);
      return n + 1 + (l ? descendants(db, l.profileId, depth + 1) : 0);
    }, 0);
}

/** Chain of codes from the admin-issued root down to this one. */
function lineage(db: MockDb, c: ReferralCode): ReferralCode[] {
  const chain = [c];
  let cur = c;
  for (let i = 0; i < 6 && cur.ownerProfileId; i++) {
    const owner = cur.ownerProfileId;
    const red = db.redemptions.find((r) => db.listings.find((l) => l.id === r.newListingId)?.profileId === owner);
    const parent = red ? db.referralCodes.find((x) => x.id === red.referralCodeId) : undefined;
    if (!parent) break;
    chain.unshift(parent);
    cur = parent;
  }
  return chain;
}

function CopyButton({ text }: { text: string }) {
  return (
    <Button variant="ghost" size="icon" className="size-7" aria-label="Copy code" onClick={(e) => { e.stopPropagation(); navigator.clipboard.writeText(text); toast.success("Copied"); }}>
      <Copy className="size-3.5" />
    </Button>
  );
}

const CodeChip = ({ code, onClick }: { code: string; onClick?: () => void }) =>
  onClick ? (
    <button type="button" onClick={onClick} className="rounded-md bg-muted px-1.5 py-0.5 font-mono text-[11px] font-medium text-primary hover:bg-accent">{code}</button>
  ) : (
    <span className="rounded-md bg-muted px-1.5 py-0.5 font-mono text-[11px] text-muted-foreground">{code}</span>
  );

/* ---------- collapsible tree ---------- */

function Branch({ db, codeIds, depth, defaultOpen, onOpenCode }: { db: MockDb; codeIds: string[]; depth: number; defaultOpen: boolean; onOpenCode: (id: string) => void }) {
  const reds = db.redemptions.filter((r) => codeIds.includes(r.referralCodeId));
  if (!reds.length || depth > 6) return null;
  return (
    <ul className="ml-3 space-y-2 border-l-2 pl-4 pt-2">
      {reds.map((r) => <Person key={r.id} db={db} redemptionId={r.id} depth={depth} defaultOpen={defaultOpen} onOpenCode={onOpenCode} />)}
    </ul>
  );
}

function Person({ db, redemptionId, depth, defaultOpen, onOpenCode }: { db: MockDb; redemptionId: string; depth: number; defaultOpen: boolean; onOpenCode: (id: string) => void }) {
  const [open, setOpen] = useState(defaultOpen);
  const r = db.redemptions.find((x) => x.id === redemptionId);
  const l = r ? db.listings.find((x) => x.id === r.newListingId) : undefined;
  if (!r || !l) return null;
  const mine = ownCodeOf(db, l.profileId);
  const total = descendants(db, l.profileId);
  const hasKids = !!mine && db.redemptions.some((x) => x.referralCodeId === mine.id);
  const name = nameOf(db, l.profileId);
  return (
    <li>
      <div className="flex flex-wrap items-center gap-2 rounded-xl border bg-card px-3 py-2">
        {hasKids ? (
          <button type="button" onClick={() => setOpen(!open)} aria-label={open ? "Collapse" : "Expand"} className="grid size-6 place-items-center rounded-md hover:bg-muted">
            {open ? <ChevronDown className="size-4" /> : <ChevronRight className="size-4" />}
          </button>
        ) : <span className="size-6" />}
        <Initials name={name} className="size-8 text-xs" />
        <div className="min-w-0">
          <p className="truncate text-sm font-medium">{name}</p>
          <p className="text-xs text-muted-foreground">Joined {r.redeemedAt}{total > 0 ? ` · vouched for ${total}` : ""}</p>
        </div>
        <div className="ml-auto flex flex-wrap items-center gap-2">
          {mine && <CodeChip code={mine.code} onClick={() => onOpenCode(mine.id)} />}
          <StatusBadge status={l.status} />
        </div>
      </div>
      {open && mine && <Branch db={db} codeIds={[mine.id]} depth={depth + 1} defaultOpen={defaultOpen} onOpenCode={onOpenCode} />}
    </li>
  );
}

function RootCode({ db, code, defaultOpen, onOpenCode }: { db: MockDb; code: ReferralCode; defaultOpen: boolean; onOpenCode: (id: string) => void }) {
  const [open, setOpen] = useState(defaultOpen);
  const kids = db.redemptions.filter((r) => r.referralCodeId === code.id).length;
  return (
    <li>
      <div className="flex flex-wrap items-center gap-3 rounded-xl border-2 border-primary/20 bg-accent/40 px-3 py-2.5">
        <button type="button" onClick={() => setOpen(!open)} disabled={!kids} aria-label={open ? "Collapse" : "Expand"} className="grid size-6 place-items-center rounded-md hover:bg-accent disabled:opacity-30">
          {open ? <ChevronDown className="size-4" /> : <ChevronRight className="size-4" />}
        </button>
        <span className="grid size-8 place-items-center rounded-full bg-primary text-primary-foreground"><KeyRound className="size-4" /></span>
        <div>
          <button type="button" onClick={() => onOpenCode(code.id)} className="font-mono text-sm font-semibold text-primary hover:underline">{code.code}</button>
          <p className="text-xs text-muted-foreground">Admin-issued · {kids} joined · {code.usesCount}/{code.maxUses} used</p>
        </div>
        <span className="ml-auto"><StateBadge s={codeState(code)} /></span>
      </div>
      {open && <Branch db={db} codeIds={[code.id]} depth={1} defaultOpen={defaultOpen} onOpenCode={onOpenCode} />}
    </li>
  );
}

function TreeView({ db, onOpenCode }: { db: MockDb; onOpenCode: (id: string) => void }) {
  const [allOpen, setAllOpen] = useState(true);
  const [key, setKey] = useState(0);
  const roots = db.referralCodes.filter((c) => c.ownerProfileId === null);
  const set = (v: boolean) => { setAllOpen(v); setKey((k) => k + 1); };
  return (
    <Panel
      title="Referral tree"
      action={
        <div className="flex gap-1">
          <Button size="sm" variant="ghost" onClick={() => set(true)}>Expand all</Button>
          <Button size="sm" variant="ghost" onClick={() => set(false)}>Collapse all</Button>
        </div>
      }
    >
      <p className="mb-4 text-sm text-muted-foreground">Who vouched for whom, starting from admin-issued codes. Click a code to open its details.</p>
      {roots.length === 0 ? (
        <div className="rounded-md border border-dashed p-4"><p className="font-medium">No admin-issued codes yet</p><p className="mt-1 text-sm text-muted-foreground">Create a code to start the tree.</p></div>
      ) : (
        <ul key={key} className="space-y-4">
          {roots.map((c) => <RootCode key={c.id} db={db} code={c} defaultOpen={allOpen} onOpenCode={onOpenCode} />)}
        </ul>
      )}
    </Panel>
  );
}

/* ---------- code detail ---------- */

function CodeDetail({ db, code, onBack, onOpenCode }: { db: MockDb; code: ReferralCode; onBack: () => void; onOpenCode: (id: string) => void }) {
  const { toggleCode } = useStore();
  const s = codeState(code);
  const chain = lineage(db, code);
  const reds = db.redemptions.filter((r) => r.referralCodeId === code.id);
  const pct = Math.min(100, Math.round((code.usesCount / code.maxUses) * 100));

  return (
    <div className="space-y-6">
      <button type="button" onClick={onBack} className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="size-4" /> All codes</button>

      <Panel
        title={code.code}
        action={
          <div className="flex items-center gap-2">
            <StateBadge s={s} />
            <CopyButton text={code.code} />
            <Button size="sm" variant={code.active ? "outline" : "default"} onClick={async () => { if (await toggleCode(code.id)) toast.success(code.active ? "Code deactivated" : "Code activated"); }}>
              {code.active ? "Deactivate" : "Activate"}
            </Button>
          </div>
        }
      >
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <StatCard label="Used" value={`${code.usesCount}/${code.maxUses}`} />
          <StatCard label="Remaining" value={Math.max(0, code.maxUses - code.usesCount)} />
          <StatCard label="Expires" value={code.expiresAt || "Never"} hint={expiryText(code.expiresAt)} />
          <StatCard label="Issued by" value={<span className="text-xl">{nameOf(db, code.ownerProfileId)}</span>} hint={code.ownerProfileId ? "Professional's personal code" : "Admin-issued"} />
        </div>
        <div className="mt-5 h-2 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-primary" style={{ width: `${pct}%` }} /></div>
      </Panel>

      {chain.length > 1 && (
        <Panel title="Chain of trust">
          <ol className="flex flex-wrap items-center gap-2 text-sm">
            {chain.map((c, i) => (
              <li key={c.id} className="flex items-center gap-2">
                {i > 0 && <ChevronRight className="size-4 text-muted-foreground" />}
                <button type="button" onClick={() => onOpenCode(c.id)} disabled={c.id === code.id} className={`rounded-xl border px-3 py-2 text-left ${c.id === code.id ? "border-primary bg-accent" : "hover:bg-muted"}`}>
                  <span className="block font-mono text-xs font-semibold">{c.code}</span>
                  <span className="block text-xs text-muted-foreground">{nameOf(db, c.ownerProfileId)}</span>
                </button>
              </li>
            ))}
          </ol>
        </Panel>
      )}

      <Panel title={`Redeemed by (${reds.length})`}>
        {reds.length === 0 ? (
          <div className="rounded-md border border-dashed p-4"><p className="font-medium">Not used yet</p><p className="mt-1 text-sm text-muted-foreground">People who join with this code will be listed here.</p></div>
        ) : (
          <ul className="divide-y">
            {reds.map((r) => {
              const l = db.listings.find((x) => x.id === r.newListingId);
              const name = nameOf(db, l?.profileId ?? null);
              const mine = l ? ownCodeOf(db, l.profileId) : undefined;
              const below = l ? descendants(db, l.profileId) : 0;
              return (
                <li key={r.id} className="flex flex-wrap items-center gap-3 py-3">
                  <Initials name={name} className="size-9 text-xs" />
                  <div className="min-w-0">
                    <p className="font-medium">{name}</p>
                    <p className="text-xs text-muted-foreground">Joined {r.redeemedAt}{below ? ` · vouched for ${below}` : ""}</p>
                  </div>
                  <div className="ml-auto flex items-center gap-2">
                    {mine ? <CodeChip code={mine.code} onClick={() => onOpenCode(mine.id)} /> : <span className="text-xs text-muted-foreground">No code yet</span>}
                    {l && <StatusBadge status={l.status} />}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </Panel>
    </div>
  );
}

/* ---------- section ---------- */

export function ReferralsSection() {
  const { db, createCode } = useStore();
  const [view, setView] = useState<"codes" | "tree">("codes");
  const [selected, setSelected] = useState<string | null>(null);
  const [nc, setNc] = useState({ code: "", maxUses: 10, expiresAt: "2027-12-31" });
  const [busy, setBusy] = useState(false);

  const states = db.referralCodes.map((c) => ({ c, s: codeState(c) }));
  const selectedCode = selected ? db.referralCodes.find((c) => c.id === selected) : undefined;
  const openCode = (id: string) => { setSelected(id); setView("codes"); };

  if (selectedCode) {
    return <CodeDetail db={db} code={selectedCode} onBack={() => setSelected(null)} onOpenCode={openCode} />;
  }

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-3">
        <StatCard label="Active codes" value={states.filter((x) => x.s === "active").length} hint={`${db.referralCodes.length} total`} />
        <StatCard label="Redemptions" value={db.redemptions.length} />
        <StatCard label="Need attention" value={states.filter((x) => x.s === "expired" || x.s === "full").length} hint="Expired or fully used" />
      </div>

      <div className="inline-flex rounded-full border bg-card p-1 text-sm">
        {(["codes", "tree"] as const).map((v) => (
          <button key={v} type="button" onClick={() => setView(v)} className={`rounded-full px-4 py-1.5 font-medium capitalize transition-colors ${view === v ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"}`}>
            {v === "codes" ? "Codes" : "Tree"}
          </button>
        ))}
      </div>

      {view === "tree" && <TreeView db={db} onOpenCode={openCode} />}

      {view === "codes" && (
        <>
          <Panel title="Create a code">
            <form
              className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[1.6fr_1fr_1.2fr_auto] lg:items-end"
              onSubmit={async (e) => {
                e.preventDefault();
                setBusy(true);
                if (await createCode({ ...nc, ownerProfileId: null })) { setNc({ ...nc, code: "" }); toast.success("Code created"); }
                setBusy(false);
              }}
            >
              <label className="space-y-1.5">
                <span className="text-sm font-medium">Code</span>
                <div className="flex gap-2">
                  <Input required placeholder="e.g. LAUNCH-2027" className="font-mono uppercase" value={nc.code} onChange={(e) => setNc({ ...nc, code: e.target.value })} />
                  <Button type="button" variant="outline" size="icon" aria-label="Generate a code" onClick={() => setNc({ ...nc, code: randomCode() })}><Dices className="size-4" /></Button>
                </div>
              </label>
              <label className="space-y-1.5">
                <span className="text-sm font-medium">Max uses</span>
                <Input type="number" min={1} max={1000} value={nc.maxUses} onChange={(e) => setNc({ ...nc, maxUses: Number(e.target.value) })} />
              </label>
              <label className="space-y-1.5">
                <span className="text-sm font-medium">Expires</span>
                <Input type="date" value={nc.expiresAt} onChange={(e) => setNc({ ...nc, expiresAt: e.target.value })} />
              </label>
              <Button type="submit" disabled={busy}><Plus className="size-4" /> {busy ? "Creating…" : "Create code"}</Button>
            </form>
          </Panel>

          <Panel title="Referral codes">
            {states.length === 0 ? (
              <div className="rounded-md border border-dashed p-4"><p className="font-medium">No codes yet</p><p className="mt-1 text-sm text-muted-foreground">Create one above to invite the first professionals.</p></div>
            ) : (
              <ul className="grid gap-3 md:grid-cols-2">
                {states.map(({ c, s }) => {
                  const pct = Math.min(100, Math.round((c.usesCount / c.maxUses) * 100));
                  return (
                    <li key={c.id}>
                      <div
                        role="button"
                        tabIndex={0}
                        onClick={() => setSelected(c.id)}
                        onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setSelected(c.id); } }}
                        className="group cursor-pointer rounded-xl border p-4 transition-all hover:border-primary/40 hover:shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1">
                            <code className="rounded-md bg-muted px-2.5 py-1 font-mono text-sm font-semibold">{c.code}</code>
                            <CopyButton text={c.code} />
                          </div>
                          <StateBadge s={s} />
                        </div>
                        <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-primary" style={{ width: `${pct}%` }} /></div>
                        <div className="mt-2 flex items-center justify-between gap-2 text-xs text-muted-foreground">
                          <span>{c.usesCount}/{c.maxUses} used · {nameOf(db, c.ownerProfileId)} · {expiryText(c.expiresAt)}</span>
                          <ChevronRight className="size-4 shrink-0 transition-transform group-hover:translate-x-0.5" />
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </Panel>
        </>
      )}
    </div>
  );
}