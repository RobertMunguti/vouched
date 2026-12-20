import type { MockDb } from "./types";

// TODO: replace with real backend data fetching. Everything below is in-memory seed data.
export const seedDb = (): MockDb => ({
  categories: [
    { id: "c1", name: "Design" },
    { id: "c2", name: "Engineering" },
    { id: "c3", name: "Finance & Legal" },
    { id: "c4", name: "Marketing" },
  ],
  skills: [
    { id: "s1", name: "Brand identity", categoryId: "c1" },
    { id: "s2", name: "UX research", categoryId: "c1" },
    { id: "s3", name: "React", categoryId: "c2" },
    { id: "s4", name: "Data engineering", categoryId: "c2" },
    { id: "s5", name: "Tax advisory", categoryId: "c3" },
    { id: "s6", name: "Contract law", categoryId: "c3" },
    { id: "s7", name: "SEO", categoryId: "c4" },
    { id: "s8", name: "Copywriting", categoryId: "c4" },
  ],
  profiles: [
    { id: "p0", role: "admin", fullName: "Ada Admin", email: "admin@vouched.test", phone: "+254700000000", verified: true },
    { id: "p1", role: "professional", fullName: "Wanjiru Kamau", email: "wanjiru@example.com", phone: "+254711111111", verified: true },
    { id: "p2", role: "professional", fullName: "Daniel Otieno", email: "daniel@example.com", phone: "+254722222222", verified: true },
    { id: "p3", role: "professional", fullName: "Amara Njoroge", email: "amara@example.com", phone: "+254733333333", verified: true },
    { id: "p4", role: "professional", fullName: "Lucas Mwangi", email: "lucas@example.com", phone: "+254744444444", verified: true },
    { id: "p5", role: "professional", fullName: "Fatima Hassan", email: "fatima@example.com", phone: "+254755555555", verified: true },
    { id: "p6", role: "professional", fullName: "Peter Kiprop", email: "peter@example.com", phone: "+254766666666", verified: true },
    { id: "p7", role: "professional", fullName: "Grace Achieng", email: "grace@example.com", phone: "+254777777777", verified: true },
    { id: "p8", role: "member", fullName: "Sam Member", email: "member@vouched.test", phone: "+254788888888", verified: true },
  ],
  listings: [
    { id: "l1", profileId: "p1", headline: "Brand designer for early-stage startups", bio: "I build identities that scale from pitch deck to storefront. 40+ brands launched across East Africa.", location: "Nairobi", yearsExperience: 9, portfolioUrl: "https://example.com/wanjiru", status: "approved", categoryId: "c1", skillIds: ["s1", "s2"] },
    { id: "l2", profileId: "p2", headline: "Senior React engineer", bio: "Product-minded frontend engineer. I ship fast, accessible interfaces and mentor small teams.", location: "Kisumu", yearsExperience: 7, portfolioUrl: "https://example.com/daniel", status: "approved", categoryId: "c2", skillIds: ["s3"] },
    { id: "l3", profileId: "p3", headline: "Tax advisor for freelancers & SMEs", bio: "Clear, practical tax planning. I handle filings so you can focus on the work.", location: "Mombasa", yearsExperience: 12, portfolioUrl: "", status: "approved", categoryId: "c3", skillIds: ["s5"] },
    { id: "l4", profileId: "p4", headline: "Data engineer — pipelines & warehousing", bio: "From messy spreadsheets to reliable dashboards. dbt, Airflow, BigQuery.", location: "Remote", yearsExperience: 6, portfolioUrl: "https://example.com/lucas", status: "approved", categoryId: "c2", skillIds: ["s4"] },
    { id: "l5", profileId: "p5", headline: "Conversion copywriter", bio: "Landing pages and emails that sell without shouting.", location: "Nairobi", yearsExperience: 5, portfolioUrl: "https://example.com/fatima", status: "approved", categoryId: "c4", skillIds: ["s8", "s7"] },
    { id: "l6", profileId: "p6", headline: "Commercial contracts lawyer", bio: "Contracts reviewed in plain English, usually within 48 hours.", location: "Eldoret", yearsExperience: 10, portfolioUrl: "", status: "pending", categoryId: "c3", skillIds: ["s6"] },
    { id: "l7", profileId: "p7", headline: "SEO strategist", bio: "Technical SEO audits and content plans for growing sites.", location: "Remote", yearsExperience: 4, portfolioUrl: "", status: "suspended", categoryId: "c4", skillIds: ["s7"] },
  ],
  referralCodes: [
    { id: "r0", code: "FOUNDER-2026", ownerProfileId: null, maxUses: 50, usesCount: 3, expiresAt: "2027-12-31", active: true },
    { id: "r1", code: "WANJIRU-7Q2X", ownerProfileId: "p1", maxUses: 5, usesCount: 2, expiresAt: "2027-06-30", active: true },
    { id: "r2", code: "DANIEL-OLD1", ownerProfileId: "p2", maxUses: 3, usesCount: 1, expiresAt: "2025-01-01", active: true },
  ],
  redemptions: [
    { id: "x1", referralCodeId: "r0", newListingId: "l1", redeemedAt: "2026-01-04" },
    { id: "x2", referralCodeId: "r0", newListingId: "l2", redeemedAt: "2026-01-09" },
    { id: "x3", referralCodeId: "r0", newListingId: "l3", redeemedAt: "2026-02-11" },
    { id: "x4", referralCodeId: "r1", newListingId: "l4", redeemedAt: "2026-03-02" },
    { id: "x5", referralCodeId: "r1", newListingId: "l5", redeemedAt: "2026-04-18" },
    { id: "x6", referralCodeId: "r2", newListingId: "l6", redeemedAt: "2024-11-20" },
  ],
  subscriptions: [{ id: "sub1", profileId: "p8", isSubscribed: false }],
  reports: [
    { id: "rp1", reporterProfileId: "p8", listingId: "l7", reason: "Asked for payment outside the platform.", status: "open" },
    { id: "rp2", reporterProfileId: "p8", listingId: "l5", reason: "Portfolio link is broken.", status: "open" },
  ],
});
