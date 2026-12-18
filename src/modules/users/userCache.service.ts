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

/** Loads a user (without password) from Redis, falling back to MongoDB. */
export const getCachedUser = async (userId: string): Promise<SafeUser | null> => {
  try {
    const cached = await client.get(key(userId));
    if (cached) return JSON.parse(cached) as SafeUser;
  } catch (err) {
    console.error("Redis read failed, falling back to MongoDB:", err);
  }

  const user = await userModel.findById(userId).lean();
  if (!user) return null;
  const safe = toSafeUser(user);

  try {
    await client.set(key(userId), JSON.stringify(safe), { EX: CACHE_TTL_SECONDS });
  } catch (err) {
    console.error("Redis write failed:", err);
  }
  return safe;
};

/** Must be called after every write to a user document. */
export const invalidateUserCache = async (userId: string) => {
  try {
    await client.del(key(String(userId)));
  } catch (err) {
    console.error("Redis delete failed:", err);
  }
};
