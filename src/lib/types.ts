export type Role = "professional" | "member" | "admin";

export interface Profile {
  id: string;
  role: Role;
  fullName: string;
  email: string;
  phone: string;
  verified?: boolean;
  status?: "active" | "pending" | "suspended";
  createdAt?: string;
  lastLoginAt?: string | null;
}

export type ListingStatus = "pending" | "approved" | "suspended";

export interface ProfessionalListing {
  id: string;
  profileId: string;
  headline: string;
  bio: string;
  location: string;
  yearsExperience: number;
  portfolioUrl: string;
  status: ListingStatus;
  categoryId: string;
  skillIds: string[];
  removalRequested?: boolean;
}

export interface Category {
  id: string;
  name: string;
}

export interface Skill {
  id: string;
  name: string;
  categoryId: string;
}

export interface ReferralCode {
  id: string;
  code: string;
  ownerProfileId: string | null;
  maxUses: number;
  usesCount: number;
  expiresAt: string; // ISO date
  active: boolean;
}

export interface ReferralRedemption {
  id: string;
  referralCodeId: string;
  newListingId: string;
  redeemedAt: string;
}

export interface Subscription {
  id: string;
  profileId: string;
  isSubscribed: boolean;
  since?: string | null;
}

export interface SubscriptionEvent {
  id: string;
  profileId: string;
  action: string;
  amountKes: number;
  createdAt: string;
}

export type ReportStatus = "open" | "resolved";

export interface Report {
  id: string;
  reporterProfileId: string;
  listingId: string;
  listingHeadline?: string;
  reason: string;
  status: ReportStatus;
}

export interface MockDb {
  profiles: Profile[];
  listings: ProfessionalListing[];
  categories: Category[];
  skills: Skill[];
  referralCodes: ReferralCode[];
  redemptions: ReferralRedemption[];
  subscriptions: Subscription[];
  subscriptionEvents?: SubscriptionEvent[];
  reports: Report[];
  stats?: { accountsByMonth: { label: string; total: number }[] };
}