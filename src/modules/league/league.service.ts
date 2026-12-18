import client from "../../config/redis";
import { formatDateInTimezone } from "../../shared/plans";
import { userModel } from "../users/user.model";
import { invalidateUserCache } from "../users/userCache.service";

export const LEVEL_BUCKETS = ["beginner", "intermediate", "advanced"] as const;
export type LevelBucket = (typeof LEVEL_BUCKETS)[number];

export const getIsoWeekForDate = (date: Date = new Date()): string => {
  const dateStr = formatDateInTimezone(date, "Asia/Kolkata");
  const d = new Date(`${dateStr}T00:00:00Z`);
  const dayNum = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(((d.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
  return `${d.getUTCFullYear()}-W${String(weekNo).padStart(2, "0")}`;
};

export const getLevelBucket = (languageLevel?: string): LevelBucket => {
  const lower = (languageLevel || "").toLowerCase();
  if (
    lower.includes("begin") ||
    lower.includes("basic") ||
    lower.includes("a1") ||
    lower.includes("a2")
  ) {
    return "beginner";
  }
  if (
    lower.includes("adv") ||
    lower.includes("fluent") ||
    lower.includes("c1") ||
    lower.includes("c2")
  ) {
    return "advanced";
  }
  return "intermediate";
};

export const getLeagueKey = (isoWeek: string, bucket: LevelBucket): string =>
  `league:${isoWeek}:${bucket}`;

export const formatShortName = (fullName?: string): string => {
  const parts = (fullName || "Learner").trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "Learner";
  if (parts.length === 1) return parts[0]!;
  return `${parts[0]} ${parts[parts.length - 1]!.charAt(0).toUpperCase()}.`;
};

export const recordLeagueXp = async (
  userId: string,
  languageLevel: string | undefined,
  amount: number,
  isGuest = false
): Promise<void> => {
  if (isGuest || !Number.isFinite(amount) || amount <= 0) return;
  const isoWeek = getIsoWeekForDate(new Date());
  const bucket = getLevelBucket(languageLevel);
  const key = getLeagueKey(isoWeek, bucket);
  try {
    await client.zIncrBy(key, amount, String(userId));
    await client.expire(key, 60 * 60 * 24 * 14);
  } catch (err) {
    console.error("Redis league increment failed:", err);
  }
};

export const removeUserFromLeagues = async (userId: string): Promise<void> => {
  const currentWeek = getIsoWeekForDate(new Date());
  const prevWeek = getIsoWeekForDate(new Date(Date.now() - 7 * 24 * 60 * 60 * 1000));
  const weeks = [currentWeek, prevWeek];
  try {
    await Promise.all(
      weeks.flatMap((week) =>
        LEVEL_BUCKETS.map((bucket) => client.zRem(getLeagueKey(week, bucket), String(userId)))
      )
    );
  } catch (err) {
    console.error("Redis league removal failed:", err);
  }
};

export const awardWeeklyLeagueBadges = async (isoWeek: string): Promise<void> => {
  for (const bucket of LEVEL_BUCKETS) {
    const key = getLeagueKey(isoWeek, bucket);
    try {
      const top3 = await client.zRangeWithScores(key, 0, 2, { REV: true });
      for (let i = 0; i < top3.length; i++) {
        const entry = top3[i]!;
        if (!entry.value || entry.score <= 0) continue;
        const rank = (i + 1) as 1 | 2 | 3;
        await userModel.updateOne(
          { _id: entry.value, "leagueBadges.week": { $ne: isoWeek } },
          {
            $push: {
              leagueBadges: {
                week: isoWeek,
                rank,
                levelBucket: bucket,
                xp: Math.round(entry.score),
                awardedAt: new Date(),
              },
            },
          }
        );
        await invalidateUserCache(entry.value);
      }
    } catch (err) {
      console.error(`Failed awarding league badges for ${key}:`, err);
    }
  }
};
