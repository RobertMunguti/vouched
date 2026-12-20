import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { toast } from "sonner";
import { canSeeContact } from "./rules";
import type { ListingStatus, MockDb, Profile, Role } from "./types";

// Base URL of the PHP API (XAMPP locally, or your hosting URL). Set VITE_API_URL in .env to override.
const API_URL: string =
  (import.meta as unknown as { env?: Record<string, string | undefined> }).env?.["VITE_API_URL"] ?? "http://localhost/vouched-api";

const AUTH_ACTIONS = new Set(["register", "register-pro", "verify", "login", "logout", "request-reset", "reset-password"]);

async function api<T = Record<string, unknown>>(action: string, body?: unknown): Promise<T> {
  const file = AUTH_ACTIONS.has(action) ? "auth.php" : "api.php";
  const init: RequestInit = { credentials: "include" }; // sends the PHP session cookie
  if (body !== undefined) {
    init.method = "POST";
    init.headers = { "Content-Type": "application/json" };
    init.body = JSON.stringify(body);
  }
  const res = await fetch(`${API_URL}/${file}?action=${action}`, init);
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error((data as { error?: string }).error ?? "Something went wrong. Please try again.");
  return data as T;
}

const emptyDb = (): MockDb => ({
  profiles: [], listings: [], categories: [], skills: [],
  referralCodes: [], redemptions: [], subscriptions: [], reports: [],
});

export interface ListingPatch {
  headline: string;
  bio: string;
  location: string;
  yearsExperience: number;
  portfolioUrl: string;
  categoryId: string;
  skillIds: string[];
}
export interface AdminUserPatch {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  role: Role;
  status: "active" | "pending" | "suspended";
  verified: boolean;
}
export interface ResetResult { link: string; emailed: boolean }

interface Store {
  db: MockDb;
  user: Profile | null;
  authReady: boolean;
  canSeeContact: boolean;
  refresh: () => Promise<Profile | null>;
  // auth (these throw so forms can show the message inline)
  login: (email: string, password: string) => Promise<Profile>;
  logout: () => Promise<void>;
  signUpMember: (d: { fullName: string; email: string; password: string }) => Promise<void>;
  signUpProfessional: (d: { fullName: string; email: string; phone: string; password: string; referralCode: string }) => Promise<void>;
  verifyPhone: (code: string) => Promise<void>;
  requestPasswordReset: (email: string) => Promise<{ devLink?: string }>;
  resetPassword: (token: string, password: string) => Promise<void>;
  // mutations: toast on failure and resolve to true/false (or null)
  setSubscribed: (v: boolean) => Promise<boolean>;
  createListing: () => Promise<string | null>;
  saveListing: (id: string, patch: ListingPatch) => Promise<boolean>;
  requestRemoval: (id: string) => Promise<boolean>;
  deleteListing: (id: string) => Promise<boolean>;
  addReport: (listingId: string, reason: string) => Promise<boolean>;
  updateProfile: (d: { fullName: string; phone: string }) => Promise<boolean>;
  changePassword: (current: string, next: string) => Promise<boolean>;
  // admin
  approveListing: (id: string) => Promise<boolean>;
  setListingStatus: (id: string, status: ListingStatus) => Promise<boolean>;
  adminSaveListing: (id: string, v: ListingPatch & { status: ListingStatus }) => Promise<boolean>;
  adminDeleteListing: (id: string) => Promise<boolean>;
  setUserStatus: (id: string, status: "active" | "suspended") => Promise<boolean>;
  adminSaveUser: (u: AdminUserPatch) => Promise<boolean>;
  adminCreateUser: (d: { fullName: string; email: string; phone: string; role: Role }) => Promise<ResetResult | null>;
  adminDeleteUser: (id: string) => Promise<boolean>;
  adminSendReset: (id: string) => Promise<ResetResult | null>;
  adminSetSubscription: (id: string, value: boolean) => Promise<boolean>;
  resolveReport: (id: string) => Promise<boolean>;
  createCode: (d: { code: string; maxUses: number; expiresAt: string; ownerProfileId: string | null }) => Promise<boolean>;
  toggleCode: (id: string) => Promise<boolean>;
  /** @deprecated the demo account switcher no longer exists; kept so older imports still compile */
  switchTo: (profileId: string | null) => void;
}

const Ctx = createContext<Store | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  const [db, setDb] = useState<MockDb>(emptyDb);
  const [user, setUser] = useState<Profile | null>(null);
  const [authReady, setAuthReady] = useState(false);

  const refresh = useCallback(async (): Promise<Profile | null> => {
    try {
      const r = await api<{ user: Profile | null; db: MockDb }>("bootstrap");
      setDb(r.db);
      setUser(r.user);
      return r.user;
    } catch {
      return null; // API offline: stay logged out with empty data
    }
  }, []);

  useEffect(() => {
    refresh().finally(() => setAuthReady(true));
  }, [refresh]);

  const store = useMemo<Store>(() => {
    /** run a mutation, refresh data, toast any error; resolves to the response or null */
    async function call<T = Record<string, unknown>>(action: string, body: unknown = {}): Promise<T | null> {
      try {
        const r = await api<T>(action, body);
        await refresh();
        return r;
      } catch (e) {
        toast.error(e instanceof Error ? e.message : "Something went wrong.");
        return null;
      }
    }
    const act = async (action: string, body: unknown = {}) => (await call(action, body)) !== null;

    return {
      db,
      user,
      authReady,
      canSeeContact: canSeeContact(db, user),
      refresh,
      login: async (email, password) => {
        await api("login", { email, password });
        const u = await refresh();
        if (!u) throw new Error("Could not load your account. Is the API running?");
        return u;
      },
      logout: async () => {
        try { await api("logout", {}); } catch { /* ignore */ }
        await refresh();
      },
      signUpMember: async ({ fullName, email, password }) => {
        await api("register", { name: fullName, email, password });
        await refresh();
      },
      signUpProfessional: async ({ fullName, email, phone, password, referralCode }) => {
        await api("register-pro", { name: fullName, email, phone, password, referralCode });
        await refresh();
      },
      verifyPhone: async (code) => {
        // Placeholder OTP: the server accepts any 6 digits and sets is_verified = 1
        await api("verify", { code });
        await refresh();
      },
      requestPasswordReset: (email) => api<{ devLink?: string }>("request-reset", { email }),
      resetPassword: async (token, password) => { await api("reset-password", { token, password }); },

      setSubscribed: (v) => act("set-subscribed", { value: v }), // TODO: real payment checkout
      createListing: async () => (await call<{ id: string }>("create-listing"))?.id ?? null,
      saveListing: (id, patch) => act("save-listing", { id, ...patch }),
      requestRemoval: (id) => act("request-removal", { id }),
      deleteListing: (id) => act("delete-listing", { id }),
      addReport: (listingId, reason) => act("add-report", { listingId, reason }),
      updateProfile: (d) => act("update-profile", d),
      changePassword: (current, next) => act("change-password", { current, next }),

      approveListing: (id) => act("approve-listing", { id }),
      setListingStatus: (id, status) => act("set-listing-status", { id, status }),
      adminSaveListing: (id, v) => act("admin-save-listing", { id, ...v }),
      adminDeleteListing: (id) => act("admin-delete-listing", { id }),
      setUserStatus: (id, status) => act("set-user-status", { id, status }),
      adminSaveUser: (u) => act("admin-save-user", u),
      adminCreateUser: async (d) => {
        const r = await call<{ resetLink: string; emailed: boolean }>("admin-create-user", d);
        return r ? { link: r.resetLink, emailed: r.emailed } : null;
      },
      adminDeleteUser: (id) => act("admin-delete-user", { id }),
      adminSendReset: async (id) => {
        const r = await call<{ link: string; emailed: boolean }>("admin-send-reset", { id });
        return r ? { link: r.link, emailed: r.emailed } : null;
      },
      adminSetSubscription: (id, value) => act("admin-set-subscription", { id, value }),
      resolveReport: (id) => act("resolve-report", { id }),
      createCode: (c) => act("create-code", { code: c.code, maxUses: c.maxUses, expiresAt: c.expiresAt }),
      toggleCode: (id) => act("toggle-code", { id }),
      switchTo: () => { /* removed: real accounts only */ },
    };
  }, [db, user, authReady, refresh]);

  return <Ctx.Provider value={store}>{children}</Ctx.Provider>;
}

export function useStore() {
  const s = useContext(Ctx);
  if (!s) throw new Error("useStore must be used inside StoreProvider");
  return s;
}