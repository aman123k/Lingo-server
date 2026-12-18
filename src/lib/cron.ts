import cron, { ScheduledTask } from "node-cron";
import client from "../redis/redisClient";
import { formatDateInTimezone } from "./plans";
import { ensureWordOfDay } from "../controller/wordOfDay/wordOfDayController";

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
};

export const stopCronJobs = (): void => {
  for (const task of tasks) {
    task.stop();
  }
  tasks.length = 0;
};
