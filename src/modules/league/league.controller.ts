import { Request, Response } from "express";
import client from "../../config/redis";
import { userModel } from "../users/user.model";
import { SafeUser } from "../users/userCache.service";
import { formatShortName, getIsoWeekForDate, getLeagueKey, getLevelBucket } from "./league.service";

export const getLeague = async (req: Request, res: Response) => {
  const user = req.user as SafeUser;
  if (user.isGuest) {
    return res.status(403).json({
      status: false,
      message: "Create a free account to join the Weekly League.",
    });
  }

  const userId = String(user._id);
  const isoWeek = getIsoWeekForDate(new Date());
  const levelBucket = getLevelBucket(user.languageLevel);
  const key = getLeagueKey(isoWeek, levelBucket);

  try {
    const myScore = await client.zScore(key, userId);
    const revRank = myScore !== null ? await client.zRevRank(key, userId) : null;
    const myRank = revRank !== null ? revRank + 1 : null;

    let groupEntries: Array<{ value: string; score: number }> = [];
    let start = 0;
    if (myRank !== null) {
      const groupIndex = Math.floor((myRank - 1) / 20);
      start = groupIndex * 20;
      groupEntries = await client.zRangeWithScores(key, start, start + 19, { REV: true });
    }

    const top3Entries = await client.zRangeWithScores(key, 0, 2, { REV: true });

    const ids = Array.from(
      new Set([...groupEntries.map((e) => e.value), ...top3Entries.map((e) => e.value)])
    );
    const users =
      ids.length > 0
        ? await userModel
            .find({ _id: { $in: ids } })
            .select("name showInLeague")
            .lean()
        : [];
    const userMap = new Map(
      users.map((u) => [
        String(u._id),
        {
          name: u.showInLeague ? formatShortName(u.name) : "Learner",
          shortName: formatShortName(u.name),
        },
      ])
    );

    const top3 = top3Entries.map((e, idx) => {
      const isMe = e.value === userId;
      const info = userMap.get(e.value);
      return {
        rank: idx + 1,
        name: isMe ? info?.shortName || "You" : info?.name || "Learner",
        xp: Math.round(e.score),
        isMe,
      };
    });

    const group = groupEntries.map((e, idx) => {
      const isMe = e.value === userId;
      const info = userMap.get(e.value);
      return {
        rank: start + idx + 1,
        name: isMe ? info?.shortName || "You" : info?.name || "Learner",
        xp: Math.round(e.score),
        isMe,
      };
    });

    return res.status(200).json({
      status: true,
      data: {
        week: isoWeek,
        levelBucket,
        myRank,
        myXp: myScore !== null ? Math.round(myScore) : 0,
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
