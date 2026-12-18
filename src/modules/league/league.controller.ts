import { Request, Response } from "express";
import client from "../../config/redis";
import { userModel } from "../users/user.model";
import { SafeUser } from "../users/userCache.service";
import { formatShortName, getIsoWeekForDate, getLeagueKey, getLevelBucket } from "./league.service";

export const getLeague = async (req: Request, res: Response) => {
  const user = req.user as SafeUser;
  const userId = String(user._id);
  const isoWeek = getIsoWeekForDate(new Date());
  const levelBucket = getLevelBucket(user.languageLevel);
  const key = getLeagueKey(isoWeek, levelBucket);

  try {
    let myScore = await client.zScore(key, userId);
    if (myScore === null) {
      await client.zAdd(key, { score: 0, value: userId });
      await client.expire(key, 60 * 60 * 24 * 14);
      myScore = 0;
    }

    const revRank = await client.zRevRank(key, userId);
    const myRank = (revRank ?? 0) + 1;
    const groupIndex = Math.floor((myRank - 1) / 20);
    const start = groupIndex * 20;
    const end = start + 19;

    const [groupEntries, top3Entries] = await Promise.all([
      client.zRangeWithScores(key, start, end, { REV: true }),
      client.zRangeWithScores(key, 0, 2, { REV: true }),
    ]);

    const ids = Array.from(
      new Set([...groupEntries.map((e) => e.value), ...top3Entries.map((e) => e.value)])
    );
    const users = await userModel
      .find({ _id: { $in: ids } })
      .select("name")
      .lean();
    const nameMap = new Map(users.map((u) => [String(u._id), formatShortName(u.name)]));

    const top3 = top3Entries.map((e, idx) => ({
      rank: idx + 1,
      name: nameMap.get(e.value) || "Learner",
      xp: Math.round(e.score),
      isMe: e.value === userId,
    }));

    const group = groupEntries.map((e, idx) => ({
      rank: start + idx + 1,
      name: nameMap.get(e.value) || "Learner",
      xp: Math.round(e.score),
      isMe: e.value === userId,
    }));

    return res.status(200).json({
      status: true,
      data: {
        week: isoWeek,
        levelBucket,
        myRank,
        myXp: Math.round(myScore),
        top3,
        group,
        badges: (user as unknown as { leagueBadges?: unknown[] }).leagueBadges || [],
      },
    });
  } catch (err) {
    console.error("Get league failed:", err);
    return res.status(500).json({ status: false, message: "Could not load weekly league" });
  }
};
