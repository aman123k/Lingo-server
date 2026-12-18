import { conversationModel } from "../modules/conversations/conversation.model";
import { userModel } from "../modules/users/user.model";
import { invalidateUserCache } from "../modules/users/userCache.service";
import { savedWordModel } from "../modules/words/savedWord.model";
import { characterModel } from "../modules/characters/character.model";
import { xpEventModel } from "../modules/progress/xpEvent.model";
import { removeUserFromLeagues } from "../modules/league/league.service";

const BATCH_SIZE = 100;
const CLEANUP_INTERVAL_MS = 60 * 60 * 1000; // 1 hour

/**
 * Deletes expired guest users (isGuest: true, guestExpiresAt < now)
 * and all of their conversations in batches so no orphaned messages remain.
 */
export const cleanupExpiredGuests = async (): Promise<number> => {
  let totalDeleted = 0;

  while (true) {
    const expired = await userModel
      .find({
        isGuest: true,
        guestExpiresAt: { $ne: null, $lt: new Date() },
      })
      .select("_id")
      .limit(BATCH_SIZE)
      .lean();

    if (expired.length === 0) break;

    const ids = expired.map((u) => u._id);
    await Promise.all([
      conversationModel.deleteMany({ userId: { $in: ids } }),
      savedWordModel.deleteMany({ userId: { $in: ids } }),
      characterModel.deleteMany({ ownerId: { $in: ids } }),
      xpEventModel.deleteMany({ userId: { $in: ids } }),
      ...ids.map((id) => removeUserFromLeagues(String(id))),
    ]);
    await userModel.deleteMany({ _id: { $in: ids } });
    await Promise.all(ids.map((id) => invalidateUserCache(String(id))));

    totalDeleted += ids.length;
    if (expired.length < BATCH_SIZE) break;
  }

  return totalDeleted;
};

/** Runs guest cleanup immediately on startup, then every hour, returning the interval handle. */
export const startGuestCleanup = (): NodeJS.Timeout => {
  const runOnce = () => {
    cleanupExpiredGuests()
      .then((count) => {
        if (count > 0) {
          console.log(`Guest cleanup removed ${count} expired guest account(s)`);
        }
      })
      .catch((err) => {
        console.error("Guest cleanup failed:", err);
      });
  };

  runOnce();
  const timer = setInterval(runOnce, CLEANUP_INTERVAL_MS);
  timer.unref();
  return timer;
};
