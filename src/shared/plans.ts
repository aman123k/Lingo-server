import { Request, Response } from "express";
import { ConversationMode } from "../modules/conversations/conversation.model";
import client from "../config/redis";

export type Plan = "guest" | "free" | "gold" | "platinum";

export type FeatureName =
  | "rephrase"
  | "hints"
  | "vocabLookup"
  | "sessionSummary"
  | "debateScorecard"
  | "customCharacters"
  | "interview"
  | "pronunciation";

/** Daily per-feature limits (total for customCharacters). 0 = locked, Infinity = unlimited. */
export const FEATURE_LIMITS: Record<FeatureName, Record<Plan, number>> = {
  rephrase: { guest: 2, free: 5, gold: 30, platinum: Infinity },
  hints: { guest: 2, free: 5, gold: 30, platinum: Infinity },
  vocabLookup: { guest: 3, free: 20, gold: 100, platinum: Infinity },
  sessionSummary: { guest: 0, free: 2, gold: 10, platinum: Infinity },
  debateScorecard: { guest: 0, free: 0, gold: 5, platinum: Infinity },
  customCharacters: { guest: 0, free: 0, gold: 3, platinum: 10 },
  interview: { guest: 0, free: 1, gold: 3, platinum: Infinity },
  pronunciation: { guest: 0, free: 3, gold: 20, platinum: Infinity },
};

/** Formats a Date as YYYY-MM-DD in the given IANA timezone (defaults to Asia/Kolkata). */
export const formatDateInTimezone = (
  date: Date = new Date(),
  timezone = "Asia/Kolkata"
): string => {
  try {
    const parts = new Intl.DateTimeFormat("en-CA", {
      timeZone: timezone || "Asia/Kolkata",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).formatToParts(date);
    const y = parts.find((p) => p.type === "year")?.value ?? "1970";
    const m = parts.find((p) => p.type === "month")?.value ?? "01";
    const d = parts.find((p) => p.type === "day")?.value ?? "01";
    return `${y}-${m}-${d}`;
  } catch {
    return date.toISOString().slice(0, 10);
  }
};

/**
 * Enforces `FEATURE_LIMITS[feature]` using Redis INCR with a 48 h TTL.
 * Sends a 403 JSON response with `{ isLimitReached: true, plan, usage }` and returns `false` when blocked.
 */
export const checkFeatureLimit = async (
  req: Request,
  res: Response,
  feature: FeatureName
): Promise<boolean> => {
  const user = req.user;
  const plan = effectivePlan(user);
  const limit = FEATURE_LIMITS[feature][plan];

  if (limit === 0) {
    res.status(403).json({
      status: false,
      isLimitReached: true,
      plan,
      usage: { used: 0, limit: 0 },
      message:
        plan === "guest"
          ? "Create a free account to use this"
          : "Upgrade your plan to use this feature.",
    });
    return false;
  }

  if (!Number.isFinite(limit)) {
    return true;
  }

  const today = formatDateInTimezone(new Date(), user?.timezone || "Asia/Kolkata");
  const key = `usage:${feature}:${user._id}:${today}`;
  try {
    const used = await client.incr(key);
    if (used === 1) {
      await client.expire(key, 48 * 60 * 60);
    }
    if (used > limit) {
      res.status(403).json({
        status: false,
        isLimitReached: true,
        plan,
        usage: { used: limit, limit },
        message:
          plan === "guest"
            ? "Daily guest limit reached. Create a free account for more."
            : `Daily limit of ${limit} reached. Upgrade for more, or come back tomorrow.`,
      });
      return false;
    }
  } catch (err) {
    console.error(`Redis feature limit check failed for ${feature}:`, err);
  }

  return true;
};

/** Refunds 1 daily use of `feature` when an AI call fails after `checkFeatureLimit` charged it. */
export const refundFeatureUse = async (
  user: PlanHolder & { _id?: unknown; timezone?: string },
  feature: FeatureName
): Promise<void> => {
  const plan = effectivePlan(user);
  const limit = FEATURE_LIMITS[feature][plan];
  if (limit === 0 || !Number.isFinite(limit) || !user?._id) return;

  const today = formatDateInTimezone(new Date(), user.timezone || "Asia/Kolkata");
  const key = `usage:${feature}:${user._id}:${today}`;
  try {
    const val = await client.decr(key);
    if (val < 0) await client.set(key, "0", { EX: 48 * 60 * 60 });
  } catch (err) {
    console.error(`Redis feature limit refund failed for ${feature}:`, err);
  }
};

/** What each paid plan costs (in paise) and how long it lasts. Keep in sync with SubscriptionModal.tsx. */
export const PLAN_CATALOG: Record<
  Exclude<Plan, "free" | "guest">,
  { amountInPaise: number; durationDays: number }
> = {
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
  interview: { guest: 0, free: Infinity, gold: Infinity, platinum: Infinity },
  negotiation: { guest: 0, free: 0, gold: 20, platinum: Infinity },
  presentation: { guest: 0, free: 0, gold: 20, platinum: Infinity },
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
  interview: "Mock Job Interview",
  negotiation: "Salary Negotiation",
  presentation: "Client Presentation",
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
