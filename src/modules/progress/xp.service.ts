import mongoose from "mongoose";
import { effectivePlan, formatDateInTimezone } from "../../shared/plans";
import { invalidateUserCache } from "../users/userCache.service";
import { userModel } from "../users/user.model";
import { xpEventModel, XpEventType } from "./xpEvent.model";
import { conversationModel } from "../conversations/conversation.model";
import { recordLeagueXp } from "../league/league.service";

const DAILY_XP_CAP = 300;

const getIsoWeekKey = (dateStr: string): string => {
  const d = new Date(`${dateStr}T00:00:00Z`);
  const dayNum = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(((d.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
  return `${d.getUTCFullYear()}-W${String(weekNo).padStart(2, "0")}`;
};

const addDays = (dateStr: string, delta: number): string => {
  const d = new Date(`${dateStr}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + delta);
  return d.toISOString().slice(0, 10);
};

export interface AwardResult {
  awarded: number;
  xpTotal: number;
  dailyGoalHit: boolean;
  streak: { current: number; longest: number; lastActiveDay: string };
}

/**
 * Awards XP idempotently for `(userId, type, refId)`, enforces a 300 XP/day cap,
 * updates the user's streak in their timezone (with 1 weekly freeze for paid users),
 * and awards +20 XP once per day when the daily message goal is reached.
 */
export const awardXp = async (
  userId: string,
  type: XpEventType,
  amount: number,
  refId: string
): Promise<AwardResult | null> => {
  if (!Number.isFinite(amount) || amount <= 0) return null;

  const user = await userModel.findById(userId).lean();
  if (!user) return null;

  const tz = user.timezone || "Asia/Kolkata";
  const today = formatDateInTimezone(new Date(), tz);

  // Check today's XP earned so far (UTC window covering the user's local day)
  const dayStart = new Date(Date.now() - 26 * 60 * 60 * 1000);
  const recentEvents = await xpEventModel.find({ userId, createdAt: { $gte: dayStart } }).lean();
  const todayXp = recentEvents
    .filter((e) => formatDateInTimezone(new Date(e.createdAt), tz) === today)
    .reduce((sum, e) => sum + e.amount, 0);

  const remainingCap = Math.max(0, DAILY_XP_CAP - todayXp);
  const actualAmount = Math.min(amount, remainingCap);
  if (actualAmount <= 0) {
    return {
      awarded: 0,
      xpTotal: user.xpTotal ?? 0,
      dailyGoalHit: false,
      streak: {
        current: user.streak?.current ?? 0,
        longest: user.streak?.longest ?? 0,
        lastActiveDay: user.streak?.lastActiveDay ?? "",
      },
    };
  }

  try {
    await xpEventModel.create({
      userId: new mongoose.Types.ObjectId(userId),
      type,
      amount: actualAmount,
      refId: String(refId),
    });
  } catch (err: any) {
    // Duplicate (userId, type, refId): never award twice
    if (err?.code === 11000) {
      return null;
    }
    throw err;
  }

  const prevStreak = user.streak || {
    current: 0,
    longest: 0,
    lastActiveDay: "",
    freezeUsedWeek: "",
  };
  let currentStreak = prevStreak.current || 0;
  let longestStreak = prevStreak.longest || 0;
  let lastActiveDay = prevStreak.lastActiveDay || "";
  let freezeUsedWeek = prevStreak.freezeUsedWeek || "";

  if (lastActiveDay !== today) {
    const yesterday = addDays(today, -1);
    const twoDaysAgo = addDays(today, -2);
    const plan = effectivePlan(user);
    const isPaid = plan === "gold" || plan === "platinum";
    const thisWeek = getIsoWeekKey(today);

    if (lastActiveDay === yesterday) {
      currentStreak += 1;
    } else if (isPaid && lastActiveDay === twoDaysAgo && freezeUsedWeek !== thisWeek) {
      // Paid streak freeze auto-covers one missed day per week
      currentStreak += 1;
      freezeUsedWeek = thisWeek;
    } else {
      currentStreak = 1;
    }
    longestStreak = Math.max(longestStreak, currentStreak);
    lastActiveDay = today;
  }

  const updated = await userModel.findByIdAndUpdate(
    userId,
    {
      $inc: { xpTotal: actualAmount },
      $set: {
        streak: {
          current: currentStreak,
          longest: longestStreak,
          lastActiveDay,
          freezeUsedWeek,
        },
      },
    },
    { new: true }
  );

  await invalidateUserCache(userId);
  await recordLeagueXp(userId, user.languageLevel, actualAmount, Boolean(user.isGuest));

  let dailyGoalHit = false;
  if (type === "message_sent") {
    const dailyGoal = user.dailyGoal || 10;
    const recentMsgs = await conversationModel
      .find({
        userId,
        role: "user",
        importedFromGuest: { $ne: true },
        timestamp: { $gte: dayStart },
      })
      .select("timestamp")
      .lean();
    const todayMsgCount = recentMsgs.filter(
      (m) => formatDateInTimezone(new Date(m.timestamp), tz) === today
    ).length;

    if (todayMsgCount >= dailyGoal) {
      const goalAward = await awardXp(userId, "daily_goal", 20, today);
      if (goalAward && goalAward.awarded > 0) {
        dailyGoalHit = true;
      }
    }
  }

  return {
    awarded: actualAmount,
    xpTotal: updated?.xpTotal ?? (user.xpTotal ?? 0) + actualAmount,
    dailyGoalHit,
    streak: {
      current: currentStreak,
      longest: longestStreak,
      lastActiveDay,
    },
  };
};

export const getXpSummary = async (userId: string) => {
  const user = await userModel.findById(userId).lean();
  if (!user) return null;

  const tz = user.timezone || "Asia/Kolkata";
  const today = formatDateInTimezone(new Date(), tz);
  const sevenDaysAgo = new Date(Date.now() - 8 * 24 * 60 * 60 * 1000);

  const events = await xpEventModel.find({ userId, createdAt: { $gte: sevenDaysAgo } }).lean();

  const byDay = new Map<string, number>();
  for (let i = 6; i >= 0; i--) {
    byDay.set(addDays(today, -i), 0);
  }
  for (const ev of events) {
    const day = formatDateInTimezone(new Date(ev.createdAt), tz);
    if (byDay.has(day)) {
      byDay.set(day, (byDay.get(day) ?? 0) + ev.amount);
    }
  }

  const last7Days = Array.from(byDay.entries()).map(([date, xp]) => ({
    date,
    xp,
  }));

  return {
    xpTotal: user.xpTotal ?? 0,
    today: byDay.get(today) ?? 0,
    dailyGoal: user.dailyGoal ?? 10,
    streak: {
      current: user.streak?.current ?? 0,
      longest: user.streak?.longest ?? 0,
      lastActiveDay: user.streak?.lastActiveDay ?? "",
    },
    last7Days,
  };
};
