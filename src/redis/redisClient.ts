import { createClient } from "redis";

// Set REDIS_URL in .env (e.g. redis://:password@host:port). Defaults to a local Redis for development.
const client = createClient({
  url: process.env.REDIS_URL || "redis://127.0.0.1:6379",
});

client.on("connect", () => {
  console.log("Connected to Redis");
});

client.on("error", (err) => {
  console.error("Redis error:", err);
});

export default client;
