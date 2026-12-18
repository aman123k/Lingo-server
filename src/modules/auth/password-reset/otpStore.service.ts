import crypto from "crypto";
import client from "../../../config/redis";

const OTP_TTL_SECONDS = 300; // matches "valid for 5 minutes" in the email
const MAX_ATTEMPTS = 5;

const codeKey = (email: string) => `otp:${email}`;
const attemptsKey = (email: string) => `otp:attempts:${email}`;

// Only a keyed hash of the code is stored, so a Redis dump doesn't reveal live codes.
const hashCode = (email: string, code: string) =>
  crypto
    .createHmac("sha256", process.env.TOKEN_KEY as string)
    .update(`${email}:${code}`)
    .digest("hex");

/** Creates a new 6-digit code for this email (replacing any previous one) and returns it. */
export const issueOtp = async (email: string): Promise<string> => {
  const code = crypto.randomInt(100000, 1000000).toString();
  await client.set(codeKey(email), hashCode(email, code), { EX: OTP_TTL_SECONDS });
  await client.del(attemptsKey(email));
  return code;
};

/**
 * Checks a code for this email. The code is single-use and is destroyed after
 * MAX_ATTEMPTS wrong guesses, so it can't be brute-forced.
 */
export const consumeOtp = async (email: string, code: unknown): Promise<boolean> => {
  const stored = await client.get(codeKey(email));
  if (!stored || typeof code !== "string" || !/^\d{6}$/.test(code.trim())) {
    if (stored) await recordFailure(email);
    return false;
  }

  const expected = Buffer.from(stored, "hex");
  const actual = Buffer.from(hashCode(email, code.trim()), "hex");
  const ok = expected.length === actual.length && crypto.timingSafeEqual(expected, actual);

  if (!ok) {
    await recordFailure(email);
    return false;
  }

  await client.del([codeKey(email), attemptsKey(email)]);
  return true;
};

const recordFailure = async (email: string) => {
  const attempts = await client.incr(attemptsKey(email));
  await client.expire(attemptsKey(email), OTP_TTL_SECONDS);
  if (attempts >= MAX_ATTEMPTS) {
    await client.del([codeKey(email), attemptsKey(email)]);
  }
};
