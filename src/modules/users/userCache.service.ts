import client from "../../config/redis";
import { userModel } from "./user.model";
import { effectivePlan } from "../../shared/plans";

const CACHE_TTL_SECONDS = 600;
const key = (userId: string) => `user:${userId}`;

export type SafeUser = Record<string, any> & {
  _id: string;
  email: string;
  name: string;
  tokenVersion: number;
  subscriptionPlan?: string;
  subscriptionExpiresAt?: Date | string | null;
};

/** Converts a user document into a plain object without the password hash. */
export const toSafeUser = (user: any): SafeUser => {
  const obj = typeof user?.toObject === "function" ? user.toObject() : { ...user };
  delete obj.password;
  delete obj.__v;
  obj._id = String(obj._id);
  return obj as SafeUser;
};

/** The shape sent to the browser: adds the plan the user is actually entitled to and hides internals. */
export const toPublicUser = (user: SafeUser) => {
  const { tokenVersion, ...rest } = user;
  return { ...rest, subscriptionPlan: effectivePlan(user) };
};

// Every write to a user bumps `user:ver:<id>`. A request that loaded the user from MongoDB only
// writes it to Redis if the version is still the one it saw before reading, so a slow request can
// never put an old copy (for example, the plan from before a payment) back into the cache.
const verKey = (userId: string) => `user:ver:${userId}`;
const VERSION_TTL_SECONDS = 24 * 60 * 60;

const SET_IF_VERSION_UNCHANGED = `
if (redis.call("GET", KEYS[2]) or "0") == ARGV[1] then
  redis.call("SET", KEYS[1], ARGV[2], "EX", ARGV[3])
  return 1
end
return 0`;

/** Loads a user (without password) from Redis, falling back to MongoDB. */
export const getCachedUser = async (userId: string): Promise<SafeUser | null> => {
  let versionBeforeRead: string | null = null;
  try {
    const [cached, version] = await Promise.all([
      client.get(key(userId)),
      client.get(verKey(userId)),
    ]);
    if (cached) return JSON.parse(cached) as SafeUser;
    versionBeforeRead = version ?? "0";
  } catch (err) {
    console.error("Redis read failed, falling back to MongoDB:", err);
  }

  const user = await userModel.findById(userId).lean();
  if (!user) return null;
  const safe = toSafeUser(user);

  if (versionBeforeRead !== null) {
    try {
      await client.eval(SET_IF_VERSION_UNCHANGED, {
        keys: [key(userId), verKey(userId)],
        arguments: [versionBeforeRead, JSON.stringify(safe), String(CACHE_TTL_SECONDS)],
      });
    } catch (err) {
      console.error("Redis write failed:", err);
    }
  }
  return safe;
};

/** Must be called after every write to a user document. */
export const invalidateUserCache = async (userId: string) => {
  const id = String(userId);
  try {
    // Bump the version first so a request that is reading MongoDB right now won't re-cache old data.
    await client.incr(verKey(id));
    await client.expire(verKey(id), VERSION_TTL_SECONDS);
    await client.del(key(id));
  } catch (err) {
    console.error("Redis delete failed:", err);
  }
};

/**
 * Writes the fresh user straight into Redis after an important change (such as a plan upgrade),
 * so the very next request sees it without waiting for a cache miss.
 */
export const refreshUserCache = async (user: unknown) => {
  const safe = toSafeUser(user);
  await invalidateUserCache(safe._id);
  try {
    await client.set(key(safe._id), JSON.stringify(safe), { EX: CACHE_TTL_SECONDS });
  } catch (err) {
    console.error("Redis refresh failed:", err);
  }
  return safe;
};
