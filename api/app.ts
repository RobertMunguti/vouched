/**
 * Vouched API for Vercel + TiDB Cloud.
 * One serverless function that replaces auth.php and api.php.
 *   GET/POST  /api/app?action=<name>
 *
 * Environment variables (Vercel → Settings → Environment Variables):
 *   DATABASE_URL           TiDB Cloud connection string (you already have this)
 *   JWT_SECRET             long random string used to sign login cookies (required)
 *   SEED_SECRET            optional; lets you load demo data once via /api/app?action=seed&secret=...
 *   APP_URL                optional; public site URL used in reset links (defaults to the request host)
 *   DEV_SHOW_RESET_LINK    "true" to return/log password-reset links instead of emailing (testing only)
 *   RESEND_API_KEY, MAIL_FROM   optional; send reset emails through Resend
 *   SUBSCRIPTION_PRICE_KES optional; defaults to 1500
 */
import { connect } from "@tidbcloud/serverless";
import bcrypt from "bcryptjs";
import { SignJWT, jwtVerify } from "jose";
import { createHash, randomBytes } from "node:crypto";

type Row = Record<string, any>;

const conn = connect({ url: process.env.DATABASE_URL });
const COOKIE = "vouched_session";
const PRICE = Number(process.env.SUBSCRIPTION_PRICE_KES ?? 1500);
const MAX_LISTINGS_PER_PRO = 5;
const DEV_LINKS = process.env.DEV_SHOW_RESET_LINK === "true";

/* ------------------------------------------------------------------ */
/* database helpers                                                    */
/* ------------------------------------------------------------------ */

type Db = { execute: (sql: string, args?: any, opts?: any) => Promise<any> };

async function q(sql: string, args: any[] = [], db: Db = conn as any): Promise<Row[]> {
  return (await db.execute(sql, args)) as Row[];
}
async function q1(sql: string, args: any[] = [], db: Db = conn as any): Promise<Row | null> {
  return (await q(sql, args, db))[0] ?? null;
}
async function run(sql: string, args: any[] = [], db: Db = conn as any): Promise<{ insertId: number; affected: number }> {
  const r: any = await db.execute(sql, args, { fullResult: true });
  return { insertId: Number(r?.lastInsertId ?? 0), affected: Number(r?.rowsAffected ?? 0) };
}

// Dates are returned as text so the browser always gets plain strings (timestamps as UTC ISO).
const TS = (c: string, alias = c) => `DATE_FORMAT(${c}, '%Y-%m-%dT%H:%i:%sZ') AS ${alias}`;
const D = (c: string, alias = c) => `DATE_FORMAT(${c}, '%Y-%m-%d') AS ${alias}`;
const USER_COLS = `id, name, email, phone, password_hash, role, status, is_verified, referral_code_used, ${TS("created_at")}, ${TS("last_login_at")}`;
const CODE_COLS = `code, owner_user_id, max_uses, uses, ${D("expires_at")}, is_active`;

/* ------------------------------------------------------------------ */
/* small utilities                                                     */
/* ------------------------------------------------------------------ */

class HttpError extends Error {
  constructor(public status: number, message: string) { super(message); }
}
const fail = (message: string, status = 400): never => { throw new HttpError(status, message); };
const ok = (body: any = { ok: true }, status = 200) => ({ status, body });
const validEmail = (e: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e);
const validPhone = (p: string) => /^[+0-9 ()-]{7,20}$/.test(p);

function text(d: Row, key: string, max: number, required = false): string {
  const v = String(d?.[key] ?? "").trim();
  if (required && v === "") fail(`Missing: ${key}`);
  if (v.length > max) fail(`${key} is too long (max ${max}).`);
  return v;
}
const validDate = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s) && !isNaN(Date.parse(s));

/* ------------------------------------------------------------------ */
/* sessions (signed cookie instead of PHP sessions)                    */
/* ------------------------------------------------------------------ */

function secret() {
  const s = process.env.JWT_SECRET;
  if (!s) throw new HttpError(500, "JWT_SECRET is not set on the server.");
  return new TextEncoder().encode(s);
}
function parseCookies(header?: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const part of (header ?? "").split(";")) {
    const i = part.indexOf("=");
    if (i > 0) out[part.slice(0, i).trim()] = decodeURIComponent(part.slice(i + 1).trim());
  }
  return out;
}
const isHttps = (req: any) => (req.headers["x-forwarded-proto"] ?? "").toString().includes("https") || !!process.env.VERCEL;

async function startSession(ctx: Ctx, uid: number) {
  const token = await new SignJWT({ uid }).setProtectedHeader({ alg: "HS256" }).setIssuedAt().setExpirationTime("30d").sign(secret());
  ctx.res.setHeader("Set-Cookie", `${COOKIE}=${token}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${30 * 86400}${isHttps(ctx.req) ? "; Secure" : ""}`);
}
function endSession(ctx: Ctx) {
  ctx.res.setHeader("Set-Cookie", `${COOKIE}=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0${isHttps(ctx.req) ? "; Secure" : ""}`);
}

interface Ctx {
  req: any;
  res: any;
  d: Row;
  me: () => Promise<Row | null>;
}

async function needUser(ctx: Ctx): Promise<Row> {
  const u = await ctx.me();
  if (!u) fail("Please log in.", 401);
  if (u!.status === "suspended") fail("This account is suspended.", 403);
  return u!;
}
async function needRole(ctx: Ctx, role: string): Promise<Row> {
  const u = await needUser(ctx);
  if (u.role !== role) fail("You are not allowed to do that.", 403);
  return u;
}

/* ------------------------------------------------------------------ */
/* shared domain helpers (ported from api.php)                         */
/* ------------------------------------------------------------------ */

async function userSubscribed(uid: number): Promise<boolean> {
  const r = await q1("SELECT is_subscribed FROM subscriptions WHERE user_id = ?", [uid]);
  return !!r && Number(r.is_subscribed) === 1;
}

async function setSubscription(uid: number, on: boolean, onAction: string, offAction: string) {
  if ((await userSubscribed(uid)) === on) return;
  const flag = on ? 1 : 0;
  await run(
    `INSERT INTO subscriptions (user_id, is_subscribed, subscribed_at) VALUES (?, ?, IF(? = 1, NOW(), NULL))
     ON DUPLICATE KEY UPDATE is_subscribed = VALUES(is_subscribed), subscribed_at = IF(VALUES(is_subscribed) = 1, NOW(), subscribed_at)`,
    [uid, flag, flag],
  );
  await run("INSERT INTO subscription_events (user_id, action, amount_kes) VALUES (?,?,?)", [uid, on ? onAction : offAction, on ? PRICE : 0]);
}

async function writeListing(lid: number, d: Row) {
  const headline = text(d, "headline", 160, true);
  const bio = text(d, "bio", 2000, true);
  const location = text(d, "location", 120, true);
  const url = text(d, "portfolioUrl", 255);
  if (url !== "" && !/^https?:\/\//i.test(url)) fail("Portfolio link must start with http:// or https://");
  const years = Math.max(0, Math.min(70, Number(d.yearsExperience ?? 0) || 0));
  const cat = Number(d.categoryId ?? 0);
  if (!(await q1("SELECT 1 AS x FROM categories WHERE id = ?", [cat]))) fail("Choose a category.");
  await run("UPDATE listings SET headline=?, bio=?, location=?, years_experience=?, portfolio_url=?, category_id=? WHERE id=?", [headline, bio, location, years, url, cat, lid]);
  await run("DELETE FROM listing_skills WHERE listing_id = ?", [lid]);
  for (const sid of Array.isArray(d.skillIds) ? d.skillIds : []) {
    await run("INSERT IGNORE INTO listing_skills (listing_id, skill_id) SELECT ?, id FROM skills WHERE id = ? AND category_id = ?", [lid, Number(sid), cat]);
  }
}

async function ownedListingId(user: Row, lid: number): Promise<number> {
  const r = await q1("SELECT id FROM listings WHERE id = ? AND user_id = ?", [lid, Number(user.id)]);
  if (!r) fail("Listing not found.", 404);
  return Number(r!.id);
}

async function makeCode(name: string): Promise<string> {
  const first = (name.trim().split(" ")[0] ?? "").replace(/[^A-Za-z]/g, "").toUpperCase();
  const base = (first || "PRO").slice(0, 8);
  for (;;) {
    const code = `${base}-${randomBytes(3).toString("hex").slice(0, 4).toUpperCase()}`;
    if (!(await q1("SELECT 1 AS x FROM referral_codes WHERE code = ?", [code]))) return code;
  }
}

function appUrl(req: any): string {
  if (process.env.APP_URL) return process.env.APP_URL.replace(/\/$/, "");
  const host = (req.headers["x-forwarded-host"] ?? req.headers.host ?? "localhost:8080").toString();
  const proto = isHttps(req) ? "https" : "http";
  return `${proto}://${host}`;
}

async function createReset(req: any, uid: number, createdBy: number | null, hours: number): Promise<string> {
  const token = randomBytes(32).toString("hex");
  await run("UPDATE password_resets SET used_at = NOW() WHERE user_id = ? AND used_at IS NULL", [uid]);
  await run(`INSERT INTO password_resets (user_id, token_hash, expires_at, created_by) VALUES (?, ?, DATE_ADD(NOW(), INTERVAL ${Math.floor(hours)} HOUR), ?)`, [
    uid, createHash("sha256").update(token).digest("hex"), createdBy,
  ]);
  return `${appUrl(req)}/reset-password?token=${token}`;
}

async function sendResetMail(to: string, name: string, link: string): Promise<boolean> {
  if (DEV_LINKS) console.log(`[reset link] ${to} ${link}`);
  const key = process.env.RESEND_API_KEY;
  if (!key) return false;
  try {
    const r = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from: process.env.MAIL_FROM ?? "Vouched <onboarding@resend.dev>",
        to,
        subject: "Reset your Vouched password",
        text: `Hi ${name},\n\nUse this link to set a new password:\n${link}\n\nIf you didn't expect this email you can ignore it.`,
      }),
    });
    return r.ok;
  } catch {
    return false;
  }
}

function profileJson(u: Row, name: boolean, contact: boolean, status = false): Row {
  const p: Row = {
    id: String(u.id),
    role: u.role,
    fullName: name ? u.name : "",
    email: contact ? u.email : "",
    phone: contact ? (u.phone ?? "") : "",
    verified: Number(u.is_verified) === 1,
  };
  if (status) {
    p.status = u.status;
    p.createdAt = u.created_at;
    p.lastLoginAt = u.last_login_at ?? null;
  }
  return p;
}

/* ------------------------------------------------------------------ */
/* bootstrap: everything the frontend needs, shaped like the old mock  */
/* ------------------------------------------------------------------ */

async function bootstrap(u: Row | null) {
  const uid = u ? Number(u.id) : 0;
  const isAdmin = !!u && u.role === "admin";
  const entitled = isAdmin || (!!u && (await userSubscribed(uid)));

  const categories = (await q("SELECT id, name FROM categories ORDER BY name")).map((r) => ({ id: String(r.id), name: r.name }));
  const skills = (await q("SELECT id, name, category_id FROM skills ORDER BY name")).map((r) => ({ id: String(r.id), name: r.name, categoryId: String(r.category_id) }));

  // referral codes + redemptions: admin sees all, a professional sees their own
  let codes: Row[] = [];
  let reds: Row[] = [];
  const redCols = `id, referral_code, listing_id, ${D("redeemed_at")}`;
  if (isAdmin) {
    codes = await q(`SELECT ${CODE_COLS} FROM referral_codes ORDER BY created_at DESC`);
    reds = await q(`SELECT ${redCols} FROM referral_redemptions ORDER BY id DESC`);
  } else if (u && u.role === "professional") {
    codes = await q(`SELECT ${CODE_COLS} FROM referral_codes WHERE owner_user_id = ?`, [uid]);
    reds = await q(
      `SELECT r.id, r.referral_code, r.listing_id, ${D("r.redeemed_at", "redeemed_at")} FROM referral_redemptions r
       JOIN referral_codes c ON c.code = r.referral_code WHERE c.owner_user_id = ? ORDER BY r.id DESC`,
      [uid],
    );
  }
  const referredListingIds = reds.map((r) => Number(r.listing_id));

  // listings visible to this viewer: approved + own + (for pros) the people they vouched for
  let where = "l.status = 'approved'";
  if (isAdmin) where = "1=1";
  else {
    if (uid) where += ` OR l.user_id = ${uid}`;
    if (referredListingIds.length) where += ` OR l.id IN (${referredListingIds.join(",")})`;
  }
  const lrows = await q(
    `SELECT l.id, l.user_id, l.category_id, l.headline, l.bio, l.location, l.years_experience, l.portfolio_url, l.status, l.removal_requested
     FROM listings l WHERE ${where} ORDER BY l.created_at DESC, l.id DESC`,
  );
  const lids = lrows.map((r) => Number(r.id));
  const skillMap: Record<number, string[]> = {};
  if (lids.length) {
    for (const r of await q(`SELECT listing_id, skill_id FROM listing_skills WHERE listing_id IN (${lids.join(",")})`)) {
      (skillMap[Number(r.listing_id)] ??= []).push(String(r.skill_id));
    }
  }
  const listings = lrows.map((r) => ({
    id: String(r.id),
    profileId: String(r.user_id),
    headline: r.headline ?? "",
    bio: r.bio ?? "",
    location: r.location ?? "",
    yearsExperience: Number(r.years_experience),
    portfolioUrl: r.portfolio_url ?? "",
    status: r.status,
    categoryId: r.category_id == null ? "" : String(r.category_id),
    skillIds: skillMap[Number(r.id)] ?? [],
    removalRequested: Number(r.removal_requested) === 1,
  }));

  // profiles: contact details only for subscribers/admin (enforced here, not in the browser)
  const referredUserIds = lrows.filter((r) => referredListingIds.includes(Number(r.id))).map((r) => Number(r.user_id));
  let urows: Row[];
  if (isAdmin) urows = await q(`SELECT ${USER_COLS} FROM users ORDER BY created_at DESC, id DESC`);
  else {
    const ids = [...new Set([...lrows.map((r) => Number(r.user_id)), ...(uid ? [uid] : [])])];
    urows = ids.length ? await q(`SELECT ${USER_COLS} FROM users WHERE id IN (${ids.join(",")})`) : [];
  }
  const profiles = urows.map((r) => {
    const id = Number(r.id);
    const contact = entitled || id === uid;
    return profileJson(r, contact || referredUserIds.includes(id), contact, isAdmin);
  });

  // subscriptions (+ history for admins)
  const subs: Row[] = [];
  const events: Row[] = [];
  if (isAdmin) {
    for (const r of await q(`SELECT user_id, is_subscribed, ${TS("subscribed_at")} FROM subscriptions`)) {
      subs.push({ id: `sub${r.user_id}`, profileId: String(r.user_id), isSubscribed: Number(r.is_subscribed) === 1, since: r.subscribed_at ?? null });
    }
    for (const e of await q(`SELECT id, user_id, action, amount_kes, ${TS("created_at")} FROM subscription_events ORDER BY id DESC LIMIT 100`)) {
      events.push({ id: String(e.id), profileId: String(e.user_id), action: e.action, amountKes: Number(e.amount_kes), createdAt: e.created_at });
    }
  } else if (u) {
    const r = await q1(`SELECT is_subscribed, ${TS("subscribed_at")} FROM subscriptions WHERE user_id = ?`, [uid]);
    subs.push({ id: `sub${uid}`, profileId: String(uid), isSubscribed: !!r && Number(r.is_subscribed) === 1, since: r?.subscribed_at ?? null });
  }

  // reports: admin all, everyone else only their own
  let rrows: Row[] = [];
  if (isAdmin) rrows = await q("SELECT id, reporter_user_id, listing_id, reason, status FROM reports ORDER BY id DESC");
  else if (u) rrows = await q("SELECT id, reporter_user_id, listing_id, reason, status FROM reports WHERE reporter_user_id = ? ORDER BY id DESC", [uid]);
  const headlines: Record<number, string> = {};
  if (rrows.length) {
    const ids = [...new Set(rrows.map((r) => Number(r.listing_id)))];
    for (const x of await q(`SELECT id, headline FROM listings WHERE id IN (${ids.join(",")})`)) headlines[Number(x.id)] = x.headline;
  }

  const db: Row = {
    categories,
    skills,
    profiles,
    listings,
    referralCodes: codes.map((c) => ({
      id: c.code, code: c.code,
      ownerProfileId: c.owner_user_id == null ? null : String(c.owner_user_id),
      maxUses: Number(c.max_uses), usesCount: Number(c.uses),
      expiresAt: c.expires_at ?? "", active: Number(c.is_active) === 1,
    })),
    redemptions: reds.map((r) => ({ id: String(r.id), referralCodeId: r.referral_code, newListingId: String(r.listing_id), redeemedAt: r.redeemed_at })),
    subscriptions: subs,
    subscriptionEvents: events,
    reports: rrows.map((r) => ({
      id: String(r.id), reporterProfileId: String(r.reporter_user_id), listingId: String(r.listing_id),
      listingHeadline: headlines[Number(r.listing_id)] ?? "", reason: r.reason, status: r.status,
    })),
  };

  // admin only: running total of accounts for the last 7 months
  if (isAdmin) {
    const now = new Date();
    const points: Row[] = [];
    for (let i = 6; i >= 0; i--) {
      const start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - i, 1));
      const end = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - i + 1, 1));
      const r = await q1("SELECT COUNT(*) AS c FROM users WHERE created_at < ?", [end.toISOString().slice(0, 19).replace("T", " ")]);
      points.push({ label: start.toLocaleString("en-US", { month: "short", timeZone: "UTC" }), total: Number(r?.c ?? 0) });
    }
    db.stats = { accountsByMonth: points };
  }

  return { user: u ? profileJson(u, true, true, true) : null, db };
}

/* ------------------------------------------------------------------ */
/* demo data (replaces seed.php)                                       */
/* ------------------------------------------------------------------ */

async function seed() {
  const hash = await bcrypt.hash("password", 10);
  const people: Record<string, [string, string, string]> = {
    "admin@vouched.test": ["Ada Admin", "+254700000000", "admin"],
    "wanjiru@example.com": ["Wanjiru Kamau", "+254711111111", "professional"],
    "daniel@example.com": ["Daniel Otieno", "+254722222222", "professional"],
    "amara@example.com": ["Amara Njoroge", "+254733333333", "professional"],
    "lucas@example.com": ["Lucas Mwangi", "+254744444444", "professional"],
    "fatima@example.com": ["Fatima Hassan", "+254755555555", "professional"],
    "peter@example.com": ["Peter Kiprop", "+254766666666", "professional"],
    "grace@example.com": ["Grace Achieng", "+254777777777", "professional"],
    "member@vouched.test": ["Sam Member", "+254788888888", "member"],
  };
  for (const [email, [name, phone, role]] of Object.entries(people)) {
    await run(
      `INSERT INTO users (name,email,phone,password_hash,role,status,is_verified) VALUES (?,?,?,?,?, 'active', 1)
       ON DUPLICATE KEY UPDATE name=VALUES(name), phone=VALUES(phone), role=VALUES(role), status='active', is_verified=1`,
      [name, email, phone, hash, role],
    );
  }
  const uid = async (email: string) => Number((await q1("SELECT id FROM users WHERE email = ?", [email]))!.id);
  const cat = async (n: string) => Number((await q1("SELECT id FROM categories WHERE name = ?", [n]))!.id);
  const skill = async (n: string) => Number((await q1("SELECT id FROM skills WHERE name = ?", [n]))!.id);

  const listings: Record<string, [string, string, string, number, string, string, string, string[]]> = {
    "wanjiru@example.com": ["Brand designer for early-stage startups", "I build identities that scale from pitch deck to storefront. 40+ brands launched across East Africa.", "Nairobi", 9, "https://example.com/wanjiru", "approved", "Design", ["Brand identity", "UX research"]],
    "daniel@example.com": ["Senior React engineer", "Product-minded frontend engineer. I ship fast, accessible interfaces and mentor small teams.", "Kisumu", 7, "https://example.com/daniel", "approved", "Engineering", ["React"]],
    "amara@example.com": ["Tax advisor for freelancers & SMEs", "Clear, practical tax planning. I handle filings so you can focus on the work.", "Mombasa", 12, "", "approved", "Finance & Legal", ["Tax advisory"]],
    "lucas@example.com": ["Data engineer — pipelines & warehousing", "From messy spreadsheets to reliable dashboards. dbt, Airflow, BigQuery.", "Remote", 6, "https://example.com/lucas", "approved", "Engineering", ["Data engineering"]],
    "fatima@example.com": ["Conversion copywriter", "Landing pages and emails that sell without shouting.", "Nairobi", 5, "https://example.com/fatima", "approved", "Marketing", ["Copywriting", "SEO"]],
    "peter@example.com": ["Commercial contracts lawyer", "Contracts reviewed in plain English, usually within 48 hours.", "Eldoret", 10, "", "pending", "Finance & Legal", ["Contract law"]],
    "grace@example.com": ["SEO strategist", "Technical SEO audits and content plans for growing sites.", "Remote", 4, "", "suspended", "Marketing", ["SEO"]],
  };
  for (const [email, [h, b, loc, yrs, url, status, c, sk]] of Object.entries(listings)) {
    const u = await uid(email);
    if (await q1("SELECT id FROM listings WHERE user_id = ?", [u])) continue;
    const r = await run("INSERT INTO listings (user_id,category_id,headline,bio,location,years_experience,portfolio_url,status) VALUES (?,?,?,?,?,?,?,?)", [u, await cat(c), h, b, loc, yrs, url, status]);
    for (const s of sk) await run("INSERT IGNORE INTO listing_skills (listing_id, skill_id) VALUES (?,?)", [r.insertId, await skill(s)]);
  }

  const codes: Record<string, [string | null, number, number, string]> = {
    "FOUNDER-2026": [null, 50, 3, "2027-12-31"],
    "WANJIRU-7Q2X": ["wanjiru@example.com", 5, 2, "2027-06-30"],
    "DANIEL-OLD1": ["daniel@example.com", 3, 1, "2025-01-01"],
  };
  for (const [code, [owner, max, uses, exp]] of Object.entries(codes)) {
    await run(
      `INSERT INTO referral_codes (code,owner_user_id,max_uses,uses,expires_at,is_active) VALUES (?,?,?,?,?,1)
       ON DUPLICATE KEY UPDATE owner_user_id=VALUES(owner_user_id), max_uses=VALUES(max_uses), uses=VALUES(uses), expires_at=VALUES(expires_at)`,
      [code, owner ? await uid(owner) : null, max, uses, exp],
    );
  }

  const lidOf = async (email: string) => Number((await q1("SELECT id FROM listings WHERE user_id = ? ORDER BY id LIMIT 1", [await uid(email)]))!.id);
  if (Number((await q1("SELECT COUNT(*) AS c FROM referral_redemptions"))!.c) === 0) {
    const red: [string, string, string][] = [
      ["FOUNDER-2026", "wanjiru@example.com", "2026-01-04"],
      ["FOUNDER-2026", "daniel@example.com", "2026-01-09"],
      ["FOUNDER-2026", "amara@example.com", "2026-02-11"],
      ["WANJIRU-7Q2X", "lucas@example.com", "2026-03-02"],
      ["WANJIRU-7Q2X", "fatima@example.com", "2026-04-18"],
      ["DANIEL-OLD1", "peter@example.com", "2024-11-20"],
    ];
    for (const [c, e, d] of red) await run("INSERT INTO referral_redemptions (referral_code, listing_id, redeemed_at) VALUES (?,?,?)", [c, await lidOf(e), d]);
  }
  if (Number((await q1("SELECT COUNT(*) AS c FROM reports"))!.c) === 0) {
    const m = await uid("member@vouched.test");
    await run("INSERT INTO reports (reporter_user_id, listing_id, reason) VALUES (?,?,?)", [m, await lidOf("grace@example.com"), "Asked for payment outside the platform."]);
    await run("INSERT INTO reports (reporter_user_id, listing_id, reason) VALUES (?,?,?)", [m, await lidOf("fatima@example.com"), "Portfolio link is broken."]);
  }
  await run("INSERT IGNORE INTO subscriptions (user_id, is_subscribed) VALUES (?, 0)", [await uid("member@vouched.test")]);
  return { seeded: true, password: "password" };
}

/* ------------------------------------------------------------------ */
/* routes                                                              */
/* ------------------------------------------------------------------ */

async function route(action: string, ctx: Ctx): Promise<{ status: number; body: any }> {
  const { d } = ctx;
  switch (action) {
    /* ---------- public / auth ---------- */
    case "bootstrap":
      return ok(await bootstrap(await ctx.me()));

    case "seed": {
      const s = process.env.SEED_SECRET;
      const given = String(ctx.req.query?.secret ?? "");
      if (!s || given !== s) fail("Not found.", 404);
      return ok(await seed());
    }

    case "register": {
      const name = text(d, "name", 120, true);
      const email = String(d.email ?? "").trim().toLowerCase();
      const pass = String(d.password ?? "");
      if (!validEmail(email)) fail("Enter a valid name and email.");
      if (pass.length < 8) fail("Password must be at least 8 characters.");
      if (await q1("SELECT id FROM users WHERE email = ?", [email])) fail("An account with that email already exists.", 409);
      const r = await run("INSERT INTO users (name, email, password_hash, role, status) VALUES (?,?,?, 'member', 'active')", [name, email, await bcrypt.hash(pass, 10)]);
      await run("INSERT IGNORE INTO subscriptions (user_id, is_subscribed) VALUES (?, 0)", [r.insertId]);
      await startSession(ctx, r.insertId);
      return ok({ ok: true }, 201);
    }

    case "register-pro": {
      const name = text(d, "name", 120, true);
      const email = String(d.email ?? "").trim().toLowerCase();
      const phone = text(d, "phone", 30);
      const pass = String(d.password ?? "");
      const code = String(d.referralCode ?? "").trim().toUpperCase();
      if (!name || !validEmail(email) || !phone) fail("Name, email and phone are required.");
      if (pass.length < 8) fail("Password must be at least 8 characters.");
      if (!code) fail("A referral code is required.");
      const hash = await bcrypt.hash(pass, 10);

      const tx = await (conn as any).begin();
      let id = 0;
      try {
        const rc = await q1("SELECT code, max_uses, uses, is_active, DATE_FORMAT(expires_at, '%Y-%m-%d') AS expires_at FROM referral_codes WHERE code = ? FOR UPDATE", [code], tx);
        if (!rc) throw new HttpError(422, "That referral code doesn't exist.");
        if (Number(rc.is_active) !== 1) throw new HttpError(422, "That referral code has been deactivated.");
        if (rc.expires_at && rc.expires_at < new Date().toISOString().slice(0, 10)) throw new HttpError(422, "That referral code has expired.");
        if (Number(rc.uses) >= Number(rc.max_uses)) throw new HttpError(422, "That referral code has reached its maximum uses.");
        if (await q1("SELECT id FROM users WHERE email = ?", [email], tx)) throw new HttpError(422, "An account with that email already exists.");

        const u = await run("INSERT INTO users (name, email, phone, password_hash, role, status, referral_code_used) VALUES (?,?,?,?, 'professional', 'pending', ?)", [name, email, phone, hash, code], tx);
        id = u.insertId;
        const firstCat = await q1("SELECT id FROM categories ORDER BY id LIMIT 1", [], tx);
        const l = await run("INSERT INTO listings (user_id, category_id, status) VALUES (?,?, 'pending')", [id, firstCat ? Number(firstCat.id) : null], tx);
        await run("INSERT INTO referral_redemptions (referral_code, listing_id, redeemed_at) VALUES (?,?, CURDATE())", [code, l.insertId], tx);
        await run("UPDATE referral_codes SET uses = uses + 1 WHERE code = ?", [code], tx);
        await tx.commit();
      } catch (e) {
        try { await tx.rollback(); } catch { /* ignore */ }
        throw e;
      }
      await startSession(ctx, id);
      return ok({ ok: true }, 201);
    }

    case "verify": {                 // placeholder OTP: accepts any 6 digits
      const u = await needUser(ctx);
      if (!/^\d{6}$/.test(String(d.code ?? "").trim())) fail("Enter the 6-digit code.");
      await run("UPDATE users SET is_verified = 1 WHERE id = ?", [Number(u.id)]);
      return ok();
    }

    case "login": {
      const email = String(d.email ?? "").trim().toLowerCase();
      const u = await q1(`SELECT ${USER_COLS} FROM users WHERE email = ?`, [email]);
      if (!u || !(await bcrypt.compare(String(d.password ?? ""), u.password_hash))) fail("Incorrect email or password.", 401);
      if (u!.status === "suspended") fail("This account is suspended.", 403);
      await run("UPDATE users SET last_login_at = NOW() WHERE id = ?", [Number(u!.id)]);
      await startSession(ctx, Number(u!.id));
      return ok();
    }

    case "logout":
      endSession(ctx);
      return ok();

    case "request-reset": {          // public "forgot password"
      const email = String(d.email ?? "").trim().toLowerCase();
      const u = await q1("SELECT id, name, email FROM users WHERE email = ? AND status <> 'suspended'", [email]);
      let link: string | null = null;
      if (u) {
        link = await createReset(ctx.req, Number(u.id), null, 2);
        await sendResetMail(u.email, u.name, link);
      }
      // same answer whether or not the email exists, so nobody can probe for accounts
      return ok(DEV_LINKS && link ? { ok: true, devLink: link } : { ok: true });
    }

    case "reset-password": {
      const pass = String(d.password ?? "");
      if (pass.length < 8) fail("Password must be at least 8 characters.");
      const hash = createHash("sha256").update(String(d.token ?? "")).digest("hex");
      const r = await q1("SELECT id, user_id FROM password_resets WHERE token_hash = ? AND used_at IS NULL AND expires_at > NOW()", [hash]);
      if (!r) fail("This reset link is invalid or has expired.");
      await run("UPDATE users SET password_hash = ? WHERE id = ?", [await bcrypt.hash(pass, 10), Number(r!.user_id)]);
      await run("UPDATE password_resets SET used_at = NOW() WHERE id = ?", [Number(r!.id)]);
      return ok();
    }

    /* ---------- professional ---------- */
    case "create-listing": {
      const u = await needRole(ctx, "professional");
      const n = await q1("SELECT COUNT(*) AS c FROM listings WHERE user_id = ?", [Number(u.id)]);
      if (Number(n!.c) >= MAX_LISTINGS_PER_PRO) fail(`You can have up to ${MAX_LISTINGS_PER_PRO} listings.`);
      const firstCat = await q1("SELECT id FROM categories ORDER BY id LIMIT 1");
      const r = await run("INSERT INTO listings (user_id, category_id, status) VALUES (?,?, 'pending')", [Number(u.id), firstCat ? Number(firstCat.id) : null]);
      return ok({ ok: true, id: String(r.insertId) }, 201);
    }

    case "save-listing": {
      const u = await needRole(ctx, "professional");
      await writeListing(await ownedListingId(u, Number(d.id ?? 0)), d);
      return ok();
    }

    case "request-removal": {
      const u = await needRole(ctx, "professional");
      const lid = await ownedListingId(u, Number(d.id ?? 0));
      await run("UPDATE listings SET removal_requested = 1 WHERE id = ?", [lid]);
      return ok();
    }

    case "delete-listing": {         // drafts only; the listing created at sign-up carries the referral record
      const u = await needRole(ctx, "professional");
      const lid = await ownedListingId(u, Number(d.id ?? 0));
      const l = await q1("SELECT status FROM listings WHERE id = ?", [lid]);
      if (l!.status !== "pending") fail("Only drafts can be deleted. Request removal instead.");
      if (await q1("SELECT 1 AS x FROM referral_redemptions WHERE listing_id = ?", [lid])) fail("This listing is linked to your referral, so it can't be deleted. Edit it or request removal.");
      await run("DELETE FROM listings WHERE id = ?", [lid]);
      return ok();
    }

    /* ---------- any logged-in user ---------- */
    case "set-subscribed": {         // TODO: replace with a real payment flow (e.g. M-Pesa) before going live
      const u = await needUser(ctx);
      if (u.role === "admin") fail("Admins already have full access.");
      await setSubscription(Number(u.id), !!d.value, "subscribed", "cancelled");
      return ok();
    }

    case "add-report": {
      const u = await needUser(ctx);
      const lid = Number(d.listingId ?? 0);
      const reason = text(d, "reason", 500, true);
      if (reason.length < 5) fail("Please add a little more detail.");
      const l = await q1("SELECT user_id FROM listings WHERE id = ? AND status = 'approved'", [lid]);
      if (!l) fail("That listing is not available.", 404);
      if (Number(l!.user_id) === Number(u.id)) fail("You can't report your own listing.");
      if (await q1("SELECT 1 AS x FROM reports WHERE reporter_user_id = ? AND listing_id = ? AND status = 'open'", [Number(u.id), lid])) fail("You already have an open report for this listing.", 409);
      await run("INSERT INTO reports (reporter_user_id, listing_id, reason) VALUES (?,?,?)", [Number(u.id), lid, reason]);
      return ok({ ok: true }, 201);
    }

    case "update-profile": {
      const u = await needUser(ctx);
      const name = text(d, "fullName", 120, true);
      const phone = text(d, "phone", 30);
      if (u.role === "professional" && phone === "") fail("Phone is required for professionals.");
      if (phone !== "" && !validPhone(phone)) fail("Enter a valid phone number.");
      await run("UPDATE users SET name = ?, phone = ? WHERE id = ?", [name, phone !== "" ? phone : null, Number(u.id)]);
      return ok();
    }

    case "change-password": {
      const u = await needUser(ctx);
      if (!(await bcrypt.compare(String(d.current ?? ""), u.password_hash))) fail("Current password is incorrect.", 403);
      const next = String(d.next ?? "");
      if (next.length < 8) fail("New password must be at least 8 characters.");
      await run("UPDATE users SET password_hash = ? WHERE id = ?", [await bcrypt.hash(next, 10), Number(u.id)]);
      return ok();
    }

    /* ---------- admin: listings, reports, codes ---------- */
    case "approve-listing": {
      await needRole(ctx, "admin");
      const lid = Number(d.id ?? 0);
      const row = await q1("SELECT l.user_id, u.name FROM listings l JOIN users u ON u.id = l.user_id WHERE l.id = ?", [lid]);
      if (!row) fail("Listing not found.", 404);
      await run("UPDATE listings SET status = 'approved', removal_requested = 0 WHERE id = ?", [lid]);
      await run("UPDATE users SET status = 'active' WHERE id = ? AND status = 'pending'", [Number(row!.user_id)]);
      if (!(await q1("SELECT 1 AS x FROM referral_codes WHERE owner_user_id = ?", [Number(row!.user_id)]))) {
        // first approval: give them their own referral code
        await run("INSERT INTO referral_codes (code, owner_user_id, max_uses, uses, expires_at, is_active) VALUES (?,?,5,0,DATE_ADD(CURDATE(), INTERVAL 1 YEAR),1)", [await makeCode(row!.name), Number(row!.user_id)]);
      }
      return ok();
    }

    case "set-listing-status": {
      await needRole(ctx, "admin");
      if (!["pending", "approved", "suspended"].includes(d.status)) fail("Invalid status.");
      await run("UPDATE listings SET status = ?, removal_requested = 0 WHERE id = ?", [d.status, Number(d.id ?? 0)]);
      return ok();
    }

    case "resolve-report": {
      await needRole(ctx, "admin");
      await run("UPDATE reports SET status = 'resolved' WHERE id = ?", [Number(d.id ?? 0)]);
      return ok();
    }

    case "create-code": {
      await needRole(ctx, "admin");
      const code = String(d.code ?? "").trim().toUpperCase();
      if (!/^[A-Z0-9-]{4,40}$/.test(code)) fail("Codes use letters, numbers and dashes (4-40 characters).");
      const max = Number(d.maxUses ?? 0);
      if (!(max >= 1 && max <= 1000)) fail("Max uses must be between 1 and 1000.");
      const exp = String(d.expiresAt ?? "");
      if (!validDate(exp)) fail("Choose a valid expiry date.");
      if (await q1("SELECT 1 AS x FROM referral_codes WHERE code = ?", [code])) fail("Code already exists.", 409);
      await run("INSERT INTO referral_codes (code, owner_user_id, max_uses, uses, expires_at, is_active) VALUES (?,NULL,?,0,?,1)", [code, max, exp]);
      return ok({ ok: true }, 201);
    }

    case "toggle-code": {
      await needRole(ctx, "admin");
      await run("UPDATE referral_codes SET is_active = 1 - is_active WHERE code = ?", [String(d.id ?? "")]);
      return ok();
    }

    case "set-user-status": {
      const admin = await needRole(ctx, "admin");
      const id = Number(d.id ?? 0);
      if (!["active", "suspended"].includes(d.status)) fail("Invalid status.");
      if (id === Number(admin.id)) fail("You can't change your own account status.");
      await run("UPDATE users SET status = ? WHERE id = ? AND role <> 'admin'", [d.status, id]);
      return ok();
    }

    /* ---------- admin: users ---------- */
    case "admin-save-user": {
      const admin = await needRole(ctx, "admin");
      const id = Number(d.id ?? 0);
      const u = await q1("SELECT id, role, status FROM users WHERE id = ?", [id]);
      if (!u) fail("User not found.", 404);
      const name = text(d, "fullName", 120, true);
      const email = text(d, "email", 190, true).toLowerCase();
      if (!validEmail(email)) fail("Enter a valid email.");
      const phone = text(d, "phone", 30);
      if (phone !== "" && !validPhone(phone)) fail("Enter a valid phone number.");
      const role = d.role ?? u!.role;
      const status = d.status ?? u!.status;
      if (!["member", "professional", "admin"].includes(role)) fail("Invalid role.");
      if (!["active", "pending", "suspended"].includes(status)) fail("Invalid status.");
      if (id === Number(admin.id) && (role !== "admin" || status === "suspended")) fail("You can't demote or suspend your own account.");
      if (await q1("SELECT 1 AS x FROM users WHERE email = ? AND id <> ?", [email, id])) fail("Another account already uses that email.", 409);
      await run("UPDATE users SET name=?, email=?, phone=?, role=?, status=?, is_verified=? WHERE id=?", [name, email, phone !== "" ? phone : null, role, status, d.verified ? 1 : 0, id]);
      return ok();
    }

    case "admin-create-user": {
      const admin = await needRole(ctx, "admin");
      const name = text(d, "fullName", 120, true);
      const email = text(d, "email", 190, true).toLowerCase();
      if (!validEmail(email)) fail("Enter a valid email.");
      const phone = text(d, "phone", 30);
      if (phone !== "" && !validPhone(phone)) fail("Enter a valid phone number.");
      const role = d.role ?? "member";
      if (!["member", "professional", "admin"].includes(role)) fail("Invalid role.");
      if (await q1("SELECT 1 AS x FROM users WHERE email = ?", [email])) fail("An account with that email already exists.", 409);
      // random password nobody knows; the person sets their own through the reset link
      const r = await run("INSERT INTO users (name, email, phone, password_hash, role, status, is_verified) VALUES (?,?,?,?,?, 'active', 1)", [name, email, phone !== "" ? phone : null, await bcrypt.hash(randomBytes(16).toString("hex"), 10), role]);
      await run("INSERT IGNORE INTO subscriptions (user_id, is_subscribed) VALUES (?, 0)", [r.insertId]);
      const link = await createReset(ctx.req, r.insertId, Number(admin.id), 72);
      return ok({ ok: true, resetLink: link, emailed: await sendResetMail(email, name, link) }, 201);
    }

    case "admin-delete-user": {
      const admin = await needRole(ctx, "admin");
      const id = Number(d.id ?? 0);
      if (id === Number(admin.id)) fail("You can't delete your own account.");
      await run("DELETE FROM users WHERE id = ?", [id]);
      return ok();
    }

    case "admin-send-reset": {
      const admin = await needRole(ctx, "admin");
      const id = Number(d.id ?? 0);
      const u = await q1("SELECT id, name, email FROM users WHERE id = ?", [id]);
      if (!u) fail("User not found.", 404);
      const link = await createReset(ctx.req, id, Number(admin.id), 24);
      return ok({ ok: true, link, emailed: await sendResetMail(u!.email, u!.name, link) });
    }

    case "admin-set-subscription": {
      await needRole(ctx, "admin");
      await setSubscription(Number(d.id ?? 0), !!d.value, "granted", "revoked");
      return ok();
    }

    /* ---------- admin: listings ---------- */
    case "admin-save-listing": {
      await needRole(ctx, "admin");
      const lid = Number(d.id ?? 0);
      if (!(await q1("SELECT 1 AS x FROM listings WHERE id = ?", [lid]))) fail("Listing not found.", 404);
      await writeListing(lid, d);
      if (["pending", "approved", "suspended"].includes(d.status)) await run("UPDATE listings SET status = ? WHERE id = ?", [d.status, lid]);
      return ok();
    }

    case "admin-delete-listing": {
      await needRole(ctx, "admin");
      await run("DELETE FROM listings WHERE id = ?", [Number(d.id ?? 0)]);
      return ok();
    }

    default:
      return fail("Unknown action.", 404);
  }
}

/* ------------------------------------------------------------------ */
/* Vercel entry point                                                  */
/* ------------------------------------------------------------------ */

export default async function handler(req: any, res: any) {
  res.setHeader("Cache-Control", "no-store");
  try {
    let d: Row = {};
    if (req.body && typeof req.body === "object") d = req.body;
    else if (typeof req.body === "string" && req.body) { try { d = JSON.parse(req.body); } catch { /* ignore */ } }

    let cached: Row | null | undefined;
    const ctx: Ctx = {
      req, res, d,
      me: async () => {
        if (cached !== undefined) return cached;
        let uid: number | null = null;
        const token = parseCookies(req.headers.cookie)[COOKIE];
        if (token) {
          try { uid = Number((await jwtVerify(token, secret())).payload.uid); } catch { uid = null; }
        }
        cached = uid ? await q1(`SELECT ${USER_COLS} FROM users WHERE id = ?`, [uid]) : null;
        return cached;
      },
    };

    const action = String(req.query?.action ?? "");
    const out = await route(action, ctx);
    return res.status(out.status).json(out.body);
  } catch (err: any) {
    if (err instanceof HttpError) return res.status(err.status).json({ error: err.message });
    console.error("API error:", err);
    return res.status(500).json({ error: "Server error. Check the Vercel function logs." });
  }
}