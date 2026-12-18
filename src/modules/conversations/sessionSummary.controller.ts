import { Request, Response } from "express";
import { Type } from "@google/genai";
import client from "../../config/redis";
import { generateJson, getLastConversations } from "../../ai/genaiClient";
import { sessionSummaryPrompt, wrapTranscript } from "../../ai/prompts/sessionSummary.prompt";
import { ERROR_MESSAGES } from "../../shared/constants/messages";
import { checkFeatureLimit, refundFeatureUse } from "../../shared/plans";
import { awardXp } from "../progress/xp.service";
import { SafeUser } from "../users/userCache.service";
import { parseMode, scopeFilter } from "./chatScope";

export interface SessionSummaryResult {
  score: number;
  strengths: string[];
  mistakes: Array<{ original: string; corrected: string; why: string }>;
  newWords: Array<{ word: string; meaning: string }>;
  nextStep: string;
}

const SESSION_SUMMARY_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    score: { type: Type.INTEGER },
    strengths: { type: Type.ARRAY, items: { type: Type.STRING } },
    mistakes: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          original: { type: Type.STRING },
          corrected: { type: Type.STRING },
          why: { type: Type.STRING },
        },
        required: ["original", "corrected", "why"],
      },
    },
    newWords: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          word: { type: Type.STRING },
          meaning: { type: Type.STRING },
        },
        required: ["word", "meaning"],
      },
    },
    nextStep: { type: Type.STRING },
  },
  required: ["score", "strengths", "mistakes", "newWords", "nextStep"],
};

const SUMMARY_CACHE_TTL_SECONDS = 60 * 60 * 24 * 7;

export const getSessionSummary = async (req: Request, res: Response) => {
  const user = req.user as SafeUser;
  const mode = parseMode(req.body?.mode);
  if (!mode) {
    return res.status(400).json({
      status: false,
      message: "Invalid or missing conversation mode",
    });
  }

  const rawSessionId = req.body?.chatSessionId;
  const sessionId =
    typeof rawSessionId === "string" && rawSessionId.trim()
      ? rawSessionId.trim().slice(0, 100)
      : "default";

  const scoped = scopeFilter(req.body || {});
  const scopeKey =
    ["characterId", "debateId", "roleplayId", "travelId"]
      .map((k) => (scoped[k] ? `${k}:${String(scoped[k])}` : ""))
      .filter(Boolean)
      .join(":") || "none";

  let chargedLimit = false;
  try {
    const messages = await getLastConversations(
      String(user._id),
      mode,
      { ...scoped, chatSessionId: sessionId },
      40
    );

    const userTurns = messages.filter((m) => m.role === "user").length;
    if (userTurns < 4) {
      return res.status(400).json({
        status: false,
        message: "Send at least 4 messages in this session to get a summary.",
      });
    }

    const lastMessageId = String((messages[0] as { _id?: unknown })?._id || "none");
    const cacheKey = `session_summary:${user._id}:${mode}:${scopeKey}:${sessionId}:${lastMessageId}`;
    const xpRefId = `${mode}:${scopeKey}:${sessionId}`;

    try {
      const cached = await client.get(cacheKey);
      if (cached) {
        const parsed = JSON.parse(cached) as SessionSummaryResult;
        const xp = await awardXp(String(user._id), "session_summary", 10, xpRefId);
        return res.status(200).json({
          status: true,
          data: parsed,
          xpAwarded: xp?.awarded ?? 0,
        });
      }
    } catch (err) {
      console.error("Redis session summary read failed:", err);
    }

    if (!(await checkFeatureLimit(req, res, "sessionSummary"))) return;
    chargedLimit = true;

    const chronological = [...messages].reverse();
    const transcript = chronological
      .map((m) => `${m.role === "user" ? "Learner" : "Tutor"}: ${m.content}`)
      .join("\n");

    const raw = await generateJson<SessionSummaryResult>(
      wrapTranscript(transcript),
      sessionSummaryPrompt(),
      SESSION_SUMMARY_SCHEMA,
      "utility"
    );

    const summary: SessionSummaryResult = {
      score: Math.max(0, Math.min(10, Math.round(Number(raw.score) || 0))),
      strengths: (Array.isArray(raw.strengths) ? raw.strengths : []).slice(0, 3),
      mistakes: (Array.isArray(raw.mistakes) ? raw.mistakes : []).slice(0, 5),
      newWords: (Array.isArray(raw.newWords) ? raw.newWords : []).slice(0, 6),
      nextStep: String(raw.nextStep || "").trim(),
    };

    try {
      await client.set(cacheKey, JSON.stringify(summary), { EX: SUMMARY_CACHE_TTL_SECONDS });
    } catch (err) {
      console.error("Redis session summary write failed:", err);
    }

    const xp = await awardXp(String(user._id), "session_summary", 10, xpRefId);

    return res.status(200).json({
      status: true,
      data: summary,
      xpAwarded: xp?.awarded ?? 0,
    });
  } catch (err) {
    if (chargedLimit) await refundFeatureUse(user, "sessionSummary");
    console.error("Session summary failed:", err);
    return res.status(503).json({
      status: false,
      message: ERROR_MESSAGES.AI_BUSY,
    });
  }
};
