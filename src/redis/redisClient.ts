import { createClient, RedisClientOptions } from "redis";
import { config } from "dotenv";
config();

/**
 * Redis connection settings, in order of preference:
 * 1. REDIS_URL, e.g. redis://default:<password>@<host>:<port> (rediss:// for TLS)
 * 2. REDIS_HOST + REDIS_PORT + REDIS_PASSWORD (+ optional REDIS_USERNAME, REDIS_TLS=true)
 * 3. Local Redis at 127.0.0.1:6379 — development only.
 *
 * Production never falls back to localhost: hosts like Render have no Redis on 127.0.0.1,
 * and that silent fallback stopped the server from starting.
 */
const buildOptions = (): RedisClientOptions => {
  const url = process.env.REDIS_URL?.trim();
  if (url) return { url };

  const host = process.env.REDIS_HOST?.trim();
  if (host) {
    const port = Number(process.env.REDIS_PORT || 14951);
    const options: RedisClientOptions = {
      socket: process.env.REDIS_TLS === "true" ? { host, port, tls: true } : { host, port },
    };
    const username = process.env.REDIS_USERNAME?.trim();
    if (username) options.username = username;
    if (process.env.REDIS_PASSWORD) options.password = process.env.REDIS_PASSWORD;
    return options;
  }

  if (process.env.NODE_ENV === "production") {
    throw new Error(
      "Redis is not configured. Set REDIS_URL (or REDIS_HOST, REDIS_PORT and REDIS_PASSWORD) in the server's environment."
    );
  }
  return { url: "redis://127.0.0.1:6379" };
};

const client = createClient(buildOptions());

client.on("connect", () => {
  console.log("Connected to Redis");
});

// Log once per outage instead of on every reconnect attempt.
let lastErrorCode: string | undefined;
client.on("error", (err: NodeJS.ErrnoException) => {
  if (err?.code === lastErrorCode) return;
  lastErrorCode = err?.code;
  console.error("Redis error:", err?.message || err);
});
client.on("ready", () => {
  lastErrorCode = undefined;
});

export default client;
