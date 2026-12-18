import { Request, Response } from "express";
import { conversationModel, ConversationMode } from "./conversation.model";
import { ERROR_MESSAGES, SUCCESS_MESSAGES } from "../../shared/constants/messages";
import {
  buildContents,
  generate,
  generateStream,
  getLastConversations,
  AIMsg,
} from "../../ai/genaiClient";
import { DAILY_LIMITS, effectivePlan, MODE_LABELS } from "../../shared/plans";
import { cleanSessionId } from "../../shared/validate";
import { SafeUser } from "../users/userCache.service";
import { resolveVoice } from "../tts/voices";
import { prewarmSpeech, splitForSpeech } from "../tts/kokoro.service";
import { awardXp } from "../progress/xp.service";

export const MAX_MESSAGE_LENGTH = 1000;

export interface Usage {
  used: number;
  limit: number | null; // null = unlimited
  remaining: number | null;
  plan: string;
}

const startOfToday = () => {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d;
};

/** How many messages the user has sent today in this mode, and how many they have left. */
export const getUsage = async (user: SafeUser, mode: ConversationMode): Promise<Usage> => {
  const plan = effectivePlan(user);
  const limit = DAILY_LIMITS[mode][plan];
  if (!Number.isFinite(limit)) return { used: 0, limit: null, remaining: null, plan };

  const used = await conversationModel.countDocuments({
    userId: user._id,
    conversationMode: mode,
    role: "user",
    importedFromGuest: { $ne: true },
    timestamp: { $gte: startOfToday() },
  });
  return { used, limit, remaining: Math.max(0, limit - used), plan };
};

/**
 * Reads the user's new message from the request.
 * Accepts { message: "..." } or the older { messages: [{ role: "user", content }] } shape, but only
 * the latest user message is used: earlier turns always come from the database, so a client can't
 * inject fake "model" turns or inflate the prompt.
 */
export const readUserMessage = (body: any): string | null => {
  let text: unknown = body?.message;
  if (typeof text !== "string" && Array.isArray(body?.messages)) {
    const last = [...body.messages].reverse().find((m: any) => m?.role === "user");
    text = last?.content;
  }
  if (typeof text !== "string") return null;
  const trimmed = text.trim();
  if (!trimmed || trimmed.length > MAX_MESSAGE_LENGTH) return null;
  return trimmed;
};

interface RunOptions {
  mode: ConversationMode;
  systemInstruction: string;
  /** Extra fields stored on both messages (e.g. characterId, topic). */
  fields?: Record<string, unknown>;
  /** Extra filter used to load this conversation's history (e.g. { debateId }). */
  historyFilter?: Record<string, unknown>;
}

/**
 * Shared flow for every AI conversation mode:
 * plan/quota check → validate message → load history → generate → save both messages → respond.
 */
export const runConversation = async (req: Request, res: Response, options: RunOptions) => {
  const { mode, systemInstruction, fields = {}, historyFilter = {} } = options;
  const user = req.user as SafeUser;

  const usage = await getUsage(user, mode);
  if (usage.limit === 0) {
    return res.status(403).json({
      status: false,
      isLimitReached: true,
      plan: usage.plan,
      usage,
      message: `${MODE_LABELS[mode]} requires a subscription. Please upgrade to continue.`,
    });
  }
  if (usage.remaining === 0) {
    return res.status(403).json({
      status: false,
      isLimitReached: true,
      plan: usage.plan,
      usage,
      message: `You've used all ${usage.limit} ${MODE_LABELS[mode]} messages for today. Upgrade for more, or come back tomorrow.`,
    });
  }

  const content = readUserMessage(req.body);
  if (!content) {
    return res.status(400).json({ status: false, message: ERROR_MESSAGES.MESSAGE_REQUIRED });
  }

  const chatSessionId = cleanSessionId(req.body?.chatSessionId);

  const history = await getLastConversations(user._id, mode, {
    ...historyFilter,
    chatSessionId,
  });
  const turns: AIMsg[] = [
    ...history.reverse().map((m) => ({ role: m.role as AIMsg["role"], content: m.content })),
    { role: "user", content },
  ];

  const wantsStream = req.query.stream === "1";
  // The client says whether it will play the reply aloud; if so, audio is made while text streams.
  const wantsSpeech = req.body?.speak === true;

  // Resolved once up front (same inputs the TTS endpoint uses) so speech can start early.
  const voicePromise = resolveVoice(user, { conversationMode: mode, ...fields });
  voicePromise.catch(() => undefined); // handled where it is awaited; avoid an unhandled rejection
  const prewarmed = new Set<string>();
  const prewarm = async (text: string, includeLast: boolean) => {
    if (!wantsSpeech) return;
    const parts = splitForSpeech(text);
    // While streaming, the last part can still grow, so only finished parts are started.
    const ready = includeLast ? parts : parts.slice(0, -1);
    if (ready.length === 0) return;
    try {
      const { voice, speed } = await voicePromise;
      prewarmSpeech(ready, { voice, speed }, prewarmed);
    } catch {
      // Speech is optional; the TTS endpoint will try again on request.
    }
  };

  const saveAndBuildPayload = async (replyText: string) => {
    const userTimestamp = new Date();
    const modelTimestamp = new Date(userTimestamp.getTime() + 50);
    const base = { conversationMode: mode, userId: user._id, chatSessionId, ...fields };

    const [userMsg, modelMsg] = await Promise.all([
      conversationModel.create({ ...base, role: "user", content, timestamp: userTimestamp }),
      conversationModel.create({
        ...base,
        role: "model",
        content: replyText,
        timestamp: modelTimestamp,
      }),
    ]);

    const [{ voice, speed }, xp] = await Promise.all([
      voicePromise,
      awardXp(user._id, "message_sent", 2, String(userMsg._id)).catch(() => null),
    ]);

    const replyPayload = {
      ...modelMsg.toObject(),
      voice,
      voiceKey: `${voice}-${speed}`,
    };

    const newUsage: Usage =
      usage.limit === null
        ? usage
        : { ...usage, used: usage.used + 1, remaining: Math.max(0, (usage.remaining ?? 0) - 1) };

    return { reply: replyPayload, userMessage: userMsg, usage: newUsage, xp };
  };

  if (wantsStream) {
    res.setHeader("Content-Type", "text/event-stream");
    res.setHeader("Cache-Control", "no-cache, no-transform");
    res.setHeader("Connection", "keep-alive");
    res.setHeader("X-Accel-Buffering", "no");
    res.flushHeaders?.();

    const abortController = new AbortController();
    let aborted = false;
    req.on("close", () => {
      if (!res.writableEnded) {
        aborted = true;
        abortController.abort();
      }
    });

    const heartbeat = setInterval(() => {
      if (!res.writableEnded) {
        res.write(": heartbeat\n\n");
        (res as any).flush?.();
      }
    }, 15_000);

    let fullReply = "";
    try {
      for await (const chunk of generateStream(
        buildContents(turns),
        systemInstruction,
        "chat",
        abortController.signal
      )) {
        if (aborted) break;
        fullReply += chunk;
        void prewarm(fullReply, false);
        res.write(`event: token\ndata: ${JSON.stringify({ t: chunk })}\n\n`);
        (res as any).flush?.();
      }

      if (aborted || !fullReply.trim()) {
        if (!aborted && !res.writableEnded) {
          res.write(
            `event: error\ndata: ${JSON.stringify({ message: ERROR_MESSAGES.AI_BUSY })}\n\n`
          );
          res.end();
        }
        return;
      }

      void prewarm(fullReply.trim(), true);
      const payload = await saveAndBuildPayload(fullReply.trim());
      if (!aborted && !res.writableEnded) {
        res.write(`event: done\ndata: ${JSON.stringify({ status: true, ...payload })}\n\n`);
        res.end();
      }
    } catch (err) {
      console.error(ERROR_MESSAGES.CHAT_RESPONSE_ERROR, err);
      if (!aborted && !res.writableEnded) {
        res.write(`event: error\ndata: ${JSON.stringify({ message: ERROR_MESSAGES.AI_BUSY })}\n\n`);
        res.end();
      }
    } finally {
      clearInterval(heartbeat);
    }
    return;
  }

  let reply: string;
  try {
    reply = await generate(buildContents(turns), systemInstruction, "chat");
  } catch (err) {
    console.error(ERROR_MESSAGES.CHAT_RESPONSE_ERROR, err);
    return res.status(503).json({ status: false, message: ERROR_MESSAGES.AI_BUSY });
  }

  void prewarm(reply, true);
  const payload = await saveAndBuildPayload(reply);
  return res.status(200).json({
    status: true,
    message: SUCCESS_MESSAGES.CHAT_RESPONSE,
    ...payload,
  });
};
