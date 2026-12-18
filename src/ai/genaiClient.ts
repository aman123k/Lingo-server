import { GoogleGenAI, ThinkingLevel } from "@google/genai";
import { conversationModel } from "../modules/conversations/conversation.model";

// AI Message Role and Message Type Definitions
export type AIMsgRole = "user" | "model";
export type AIMsg = { role: AIMsgRole; content: string };

/**
 * Model fallback chains (free-tier, stable models as of Dec 2026).
 * Override with comma-separated lists in GEMINI_CHAT_MODELS / GEMINI_UTILITY_MODELS
 * when Google retires or adds models — no code change needed.
 *
 * - chat: conversational replies → Flash-Lite first (fast), bigger models as fallbacks.
 * - utility: translation + grammar feedback (speed matters) → Flash-Lite first.
 */
const modelsFromEnv = (name: string, fallback: string[]) => {
  const fromEnv = (process.env[name] || "")
    .split(",")
    .map((m) => m.trim())
    .filter(Boolean);
  return fromEnv.length > 0 ? fromEnv : fallback;
};

const MODEL_CHAINS = {
  chat: () =>
    modelsFromEnv("GEMINI_CHAT_MODELS", [
      "gemini-3.5-flash-lite",
      "gemini-3.6-flash",
      "gemini-3.8-flash",
    ]),
  utility: () =>
    modelsFromEnv("GEMINI_UTILITY_MODELS", [
      "gemini-3.5-flash-lite",
      "gemini-3.6-flash",
      "gemini-3.1-flash-lite",
    ]),
};

// Minimal thinking keeps replies fast (Flash-Lite answers in ~1.5 s; 3.8 Flash took 10-20 s in tests).
// gemini-3.8-flash does not accept MINIMAL, so it gets LOW.
const thinkingFor = (model: string) =>
  model.startsWith("gemini-3.8") ? ThinkingLevel.LOW : ThinkingLevel.MINIMAL;

const MAX_OUTPUT_TOKENS = {
  chat: 1024,
  utility: 2048,
};

export type GenerationKind = keyof typeof MODEL_CHAINS;

let client: GoogleGenAI | null = null;
const getClient = () => {
  if (!client) {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) throw new Error("Missing GEMINI_API_KEY");
    client = new GoogleGenAI({ apiKey });
  }
  return client;
};

// Errors worth retrying on the next model: rate limit, overload, server error, or retired model.
const RETRYABLE_STATUS = new Set([404, 408, 429, 500, 502, 503, 504]);

// Getting the last conversation messages, with optional extra filters (e.g. character, topic)
export const getLastConversations = async (
  userId: string,
  mode: string,
  extraFilter: Record<string, unknown> = {},
  limit = 40
) => {
  const filter: Record<string, unknown> = { userId, conversationMode: mode };
  const { chatSessionId, ...rest } = extraFilter;
  Object.assign(filter, rest);

  if (!chatSessionId || chatSessionId === "default") {
    filter.$or = [
      { chatSessionId: "default" },
      { chatSessionId: { $exists: false } },
      { chatSessionId: null },
      { chatSessionId: "" },
    ];
  } else {
    filter.chatSessionId = chatSessionId;
  }

  return conversationModel
    .find(filter)
    .select("role content")
    .sort({ timestamp: -1 })
    .limit(limit)
    .lean();
};

// Function to Build Contents for GenAI Client
export const buildContents = (messages: AIMsg[]) => {
  return messages
    .filter(
      (m) =>
        (m?.role === "user" || m?.role === "model") &&
        typeof m?.content === "string" &&
        m.content.length > 0
    )
    .map((msg) => ({
      role: msg.role,
      parts: [{ text: msg.content }],
    }));
};

/**
 * Generates a reply, walking down the model chain when a model is rate-limited,
 * overloaded or retired.
 */
export const generate = async (
  contents: ReturnType<typeof buildContents> | string,
  systemInstruction: string,
  kind: GenerationKind = "chat"
): Promise<string> => {
  const ai = getClient();
  let lastError: unknown;
  const deadline = Date.now() + TOTAL_BUDGET_MS[kind];

  // Two passes over the model chain: Google's free tier often returns 503 ("model overloaded")
  // for a few seconds at a time, so after every model fails we pause briefly and try once more.
  for (let pass = 0; pass < 2; pass++) {
    if (pass > 0) {
      if (Date.now() + 1500 + 5_000 > deadline) break;
      await sleep(1500);
      console.warn(`All Gemini ${kind} models were busy; retrying once.`);
    }

    for (const model of MODEL_CHAINS[kind]()) {
      const remaining = deadline - Date.now();
      // Not enough time left for a useful attempt: stop instead of keeping the user waiting.
      if (remaining < 5_000) break;
      try {
        const response = await ai.models.generateContent({
          model,
          contents,
          config: {
            systemInstruction,
            maxOutputTokens: MAX_OUTPUT_TOKENS[kind],
            thinkingConfig: { thinkingLevel: thinkingFor(model) },
            // Don't let one slow model hold the user: give up and try the next one.
            httpOptions: { timeout: Math.min(REQUEST_TIMEOUT_MS[kind], remaining) },
            ...(kind === "utility" ? { temperature: 0 } : {}),
          },
        });
        const text = response.text?.trim();
        if (text) return text;
        lastError = new Error(`Empty response from ${model}`);
      } catch (err: any) {
        lastError = err;
        const status = Number(err?.status);
        const timedOut =
          err?.name === "AbortError" || /timed? ?out|aborted/i.test(String(err?.message));
        if (!timedOut && !RETRYABLE_STATUS.has(status)) throw err;
        console.warn(
          `Gemini model ${model} failed (${timedOut ? "timeout" : status}); trying next model.`
        );
      }
    }
  }

  throw lastError;
};

/**
 * Generates structured JSON using `responseMimeType: "application/json"` and `responseSchema`.
 * Validates JSON parsing and retries once on invalid JSON.
 */
export const generateJson = async <T>(
  contents: ReturnType<typeof buildContents> | string,
  systemInstruction: string,
  schema: Record<string, unknown>,
  kind: GenerationKind = "utility"
): Promise<T> => {
  const ai = getClient();
  let lastError: unknown;

  for (const model of MODEL_CHAINS[kind]()) {
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const response = await ai.models.generateContent({
          model,
          contents,
          config: {
            systemInstruction,
            maxOutputTokens: MAX_OUTPUT_TOKENS[kind],
            thinkingConfig: { thinkingLevel: thinkingFor(model) },
            responseMimeType: "application/json",
            responseSchema: schema as any,
            temperature: 0,
            httpOptions: { timeout: REQUEST_TIMEOUT_MS[kind] },
          },
        });
        const raw = response.text?.trim();
        if (!raw) throw new Error(`Empty JSON response from ${model}`);
        const parsed = JSON.parse(raw) as T;
        if (parsed === null || typeof parsed !== "object") {
          throw new Error("Parsed JSON is not an object");
        }
        return parsed;
      } catch (err: any) {
        lastError = err;
        const status = Number(err?.status);
        const isJsonErr =
          err instanceof SyntaxError || /Parsed JSON|Empty JSON/i.test(String(err?.message));
        if (isJsonErr && attempt === 0) {
          continue;
        }
        const timedOut =
          err?.name === "AbortError" || /timed? ?out|aborted/i.test(String(err?.message));
        if (timedOut || RETRYABLE_STATUS.has(status) || isJsonErr) {
          break; // Try next model
        }
        throw err;
      }
    }
  }

  throw lastError;
};

/**
 * Streams a reply token-by-token. Falls back to the next model ONLY before the first
 * chunk is yielded; once streaming starts, any error propagates to the caller.
 */
export async function* generateStream(
  contents: ReturnType<typeof buildContents> | string,
  systemInstruction: string,
  kind: GenerationKind = "chat",
  signal?: AbortSignal
): AsyncGenerator<string, void, unknown> {
  const ai = getClient();
  let lastError: unknown;

  for (const model of MODEL_CHAINS[kind]()) {
    if (signal?.aborted) return;
    let emitted = false;
    try {
      const stream = await ai.models.generateContentStream({
        model,
        contents,
        config: {
          systemInstruction,
          maxOutputTokens: MAX_OUTPUT_TOKENS[kind],
          thinkingConfig: { thinkingLevel: thinkingFor(model) },
          httpOptions: { timeout: REQUEST_TIMEOUT_MS[kind] },
          ...(signal ? { abortSignal: signal } : {}),
        },
      });

      for await (const chunk of stream) {
        if (signal?.aborted) return;
        const text = chunk.text;
        if (text) {
          emitted = true;
          yield text;
        }
      }
      if (emitted) return;
      lastError = new Error(`Empty stream from ${model}`);
    } catch (err: any) {
      if (signal?.aborted) return;
      if (emitted) throw err; // Cannot fall back after tokens have already been sent
      lastError = err;
      const status = Number(err?.status);
      const timedOut =
        err?.name === "AbortError" || /timed? ?out|aborted/i.test(String(err?.message));
      if (!timedOut && !RETRYABLE_STATUS.has(status)) throw err;
    }
  }

  throw lastError;
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

// Per-request timeout for each model attempt.
const REQUEST_TIMEOUT_MS = {
  chat: 15_000,
  utility: 10_000,
};

// Hard cap on the whole call (all models, both passes) so a reply or an error always arrives quickly.
const TOTAL_BUDGET_MS = {
  chat: 35_000,
  utility: 20_000,
};
