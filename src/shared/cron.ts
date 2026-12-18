import cron, { ScheduledTask } from "node-cron";
import client from "../config/redis";
import { formatDateInTimezone } from "./plans";
import { ensureWordOfDay } from "../modules/word-of-day/wordOfDay.controller";
import { awardWeeklyLeagueBadges, getIsoWeekForDate } from "../modules/league/league.service";

const tasks: ScheduledTask[] = [];

const isCronEnabled = (): boolean =>
  process.env.CRON_ENABLED === "true" ||
  (process.env.CRON_ENABLED !== "false" && process.env.NODE_ENV === "production");

/** Runs `fn` only if this server instance acquires the Redis NX lock for `period`. */
export const runWithCronLock = async (
  jobName: string,
  period: string,
  ttlSeconds: number,
  fn: () => Promise<void>
): Promise<void> => {
  const lockKey = `cron:${jobName}:${period}`;
  try {
    const acquired = await client.set(lockKey, "1", { NX: true, EX: ttlSeconds });
    if (!acquired) return;
  } catch (err) {
    console.error(`Cron lock check failed for ${jobName}:`, err);
    return;
  }

  try {
    await fn();
  } catch (err) {
    console.error(`Cron job ${jobName} failed:`, err);
  }
};

export const startCronJobs = (): void => {
  if (!isCronEnabled()) {
    return;
  }

  // Generate tomorrow's Word of the Day at 00:05 Asia/Kolkata
  const wodTask = cron.schedule(
    "5 0 * * *",
    () => {
      const tomorrow = formatDateInTimezone(
        new Date(Date.now() + 24 * 60 * 60 * 1000),
        "Asia/Kolkata"
      );
      void runWithCronLock("word-of-day", tomorrow, 23 * 60 * 60, async () => {
        await ensureWordOfDay(tomorrow);
      });
    },
    { timezone: "Asia/Kolkata" }
  );
  tasks.push(wodTask);

  // Award weekly league top-3 badges every Monday at 00:05 Asia/Kolkata
  const leagueTask = cron.schedule(
    "5 0 * * 1",
    () => {
      const lastWeek = getIsoWeekForDate(new Date(Date.now() - 24 * 60 * 60 * 1000));
      void runWithCronLock("weekly-league", lastWeek, 6 * 24 * 60 * 60, async () => {
        await awardWeeklyLeagueBadges(lastWeek);
      });
    },
    { timezone: "Asia/Kolkata" }
  );
  tasks.push(leagueTask);
};

export const stopCronJobs = (): void => {
  for (const task of tasks) {
    task.stop();
  }
  tasks.length = 0;
};
