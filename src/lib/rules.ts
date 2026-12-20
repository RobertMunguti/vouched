import type { MockDb, Profile, ReferralCode } from "./types";

/**
 * SINGLE SOURCE OF TRUTH for contact gating.
 * TODO: replace with real subscription/entitlement check from the backend.
 */
export function canSeeContact(db: MockDb, user: Profile | null): boolean {
  if (!user) return false;
  if (user.role === "admin") return true;
  return db.subscriptions.some((s) => s.profileId === user.id && s.isSubscribed);
}

/** Returns an error message, or null when the code can be redeemed. */
export function validateReferralCode(
  codes: ReferralCode[],
  input: string,
  now: Date = new Date(),
): { error: string; code?: undefined } | { error: null; code: ReferralCode } {
  // TODO: replace with real server-side referral code validation
  const trimmed = input.trim().toUpperCase();
  if (!trimmed) return { error: "A referral code is required to join." };
  const code = codes.find((c) => c.code.toUpperCase() === trimmed);
  if (!code) return { error: "That referral code doesn't exist." };
  if (!code.active) return { error: "That referral code has been deactivated." };
  if (new Date(code.expiresAt + "T23:59:59") < now) return { error: "That referral code has expired." };
  if (code.usesCount >= code.maxUses) return { error: "That referral code has reached its maximum uses." };
  return { error: null, code };
}

export function generateCode(name: string): string {
  const base = (name.split(" ")[0] || "PRO").toUpperCase().replace(/[^A-Z]/g, "").slice(0, 8);
  const rand = Math.random().toString(36).slice(2, 6).toUpperCase();
  return `${base}-${rand}`;
}

export const uid = (p: string) => `${p}${Math.random().toString(36).slice(2, 9)}`;
