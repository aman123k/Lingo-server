import { ConversationMode } from "../model/conversationModel";

export type Plan = "guest" | "free" | "gold" | "platinum";

/** What each paid plan costs (in paise) and how long it lasts. Keep in sync with SubscriptionModal.tsx. */
export const PLAN_CATALOG: Record<Exclude<Plan, "free" | "guest">, { amountInPaise: number; durationDays: number }> = {
  gold: { amountInPaise: 79900, durationDays: 30 }, // ₹799 / month
  platinum: { amountInPaise: 599900, durationDays: 365 }, // ₹5,999 / year
};

const parsedGuestLimit = Number(process.env.GUEST_DAILY_CHAT_LIMIT ?? "5");
const GUEST_CHAT_LIMIT =
  Number.isFinite(parsedGuestLimit) && parsedGuestLimit >= 0 ? parsedGuestLimit : 5;

/**
 * Daily message limits per learning mode and plan.
 * 0 = not available on this plan, Infinity = unlimited.
 */
export const DAILY_LIMITS: Record<ConversationMode, Record<Plan, number>> = {
  chat: { guest: GUEST_CHAT_LIMIT, free: 10, gold: Infinity, platinum: Infinity },
  character: { guest: 0, free: 0, gold: Infinity, platinum: Infinity },
  debate: { guest: 0, free: 0, gold: Infinity, platinum: Infinity },
  roleplay: { guest: 0, free: 0, gold: Infinity, platinum: Infinity },
  business: { guest: 0, free: 0, gold: 20, platinum: Infinity },
  vocab: { guest: 0, free: 0, gold: 20, platinum: Infinity },
  story: { guest: 0, free: 0, gold: 20, platinum: Infinity },
  travel: { guest: 0, free: 0, gold: 20, platinum: Infinity },
};

export const MODE_LABELS: Record<ConversationMode, string> = {
  chat: "Natural Chat",
  character: "Character Dialogues",
  debate: "Intellectual Debates",
  roleplay: "Immersive Roleplays",
  business: "Business Coach",
  vocab: "Vocab Arena",
  story: "Story Builder",
  travel: "Travel Survival",
};

interface PlanHolder {
  isGuest?: boolean;
  subscriptionPlan?: string;
  subscriptionExpiresAt?: Date | string | null;
}

/**
 * The plan a user is actually entitled to right now.
 * Guest users always get "guest".
 * A paid plan whose expiry date has passed counts as "free".
 * Paid plans without an expiry date (bought before expiry tracking existed) stay active.
 */
export const effectivePlan = (user: PlanHolder): Plan => {
  if (user?.isGuest) return "guest";
  const plan = (user?.subscriptionPlan as Plan) || "free";
  if (plan === "free" || plan === "guest") return "free";
  if (user.subscriptionExpiresAt && new Date(user.subscriptionExpiresAt).getTime() < Date.now()) {
    return "free";
  }
  return plan;
};

/** Computes the new expiry date when a plan is purchased, extending any remaining time on the same plan. */
export const nextExpiry = (user: PlanHolder, plan: Exclude<Plan, "free" | "guest">): Date => {
  const now = Date.now();
  const current =
    effectivePlan(user) === plan && user.subscriptionExpiresAt
      ? new Date(user.subscriptionExpiresAt).getTime()
      : now;
  const start = Math.max(now, current);
  return new Date(start + PLAN_CATALOG[plan].durationDays * 24 * 60 * 60 * 1000);
};
