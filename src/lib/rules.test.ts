import { describe, expect, it } from "vitest";
import { canSeeContact, validateReferralCode } from "./rules";
import { seedDb } from "./mockData";

const now = new Date("2026-11-09");

describe("referral codes", () => {
  const { referralCodes } = seedDb();
  it("accepts an active, unexpired code under max uses", () => {
    expect(validateReferralCode(referralCodes, "wanjiru-7q2x", now).error).toBeNull();
  });
  it("rejects an expired code", () => {
    expect(validateReferralCode(referralCodes, "DANIEL-OLD1", now).error).toMatch(/expired/);
  });
  it("rejects a code at max uses", () => {
    const codes = referralCodes.map((c) => ({ ...c, usesCount: c.maxUses }));
    expect(validateReferralCode(codes, "WANJIRU-7Q2X", now).error).toMatch(/maximum/);
  });
  it("rejects an inactive code", () => {
    const codes = referralCodes.map((c) => ({ ...c, active: false }));
    expect(validateReferralCode(codes, "WANJIRU-7Q2X", now).error).toMatch(/deactivated/);
  });
  it("rejects an empty code", () => {
    expect(validateReferralCode(referralCodes, "  ", now).error).not.toBeNull();
  });
});

describe("contact gating", () => {
  it("hides contact for unsubscribed members and visitors, shows when subscribed", () => {
    const db = seedDb();
    const member = db.profiles.find((p) => p.id === "p8")!;
    expect(canSeeContact(db, null)).toBe(false);
    expect(canSeeContact(db, member)).toBe(false);
    db.subscriptions[0]!.isSubscribed = true;
    expect(canSeeContact(db, member)).toBe(true);
  });
});
