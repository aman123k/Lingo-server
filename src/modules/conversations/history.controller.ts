import { Request, Response } from "express";
import mongoose from "mongoose";
import { conversationModel } from "./conversation.model";
import { ERROR_MESSAGES, SUCCESS_MESSAGES } from "../../shared/constants/messages";
import { WELCOME_TEMPLATES } from "../../shared/templates/welcome.template";
import { parseMode, scopeFilter, sessionFilter } from "./chatScope";
import { cleanSessionId, isObjectId } from "../../shared/validate";
import { getUsage } from "./runConversation.service";
import { SafeUser } from "../users/userCache.service";
import { resolveVoice, PersonaLookupResult } from "../tts/voices";

const chatHistory = async (req: Request, res: Response) => {
  try {
    const user = req.user as SafeUser;
    const query = req.query as Record<string, unknown>;
    const userId = new mongoose.Types.ObjectId(user._id);

    const conversationMode = parseMode(query.mode) ?? "chat";
    const scope = scopeFilter(query, { includeText: true });

    // Cursor-based pagination (?before=<messageId>&limit=30), with `page` kept for backward compatibility.
    const limit = Math.min(Math.max(parseInt(String(query.limit)) || 30, 1), 50);
    const beforeId = typeof query.before === "string" ? query.before.trim() : "";
    const hasCursor = isObjectId(beforeId);
    const page = Math.max(parseInt(String(query.page)) || 1, 1);
    const skip = hasCursor ? 0 : (page - 1) * limit;

    // Resolve the active chat session: the one asked for, else the most recent, else a new one.
    const requested = query.sessionId;
    let chatSessionId: string;
    if (
      typeof requested === "string" &&
      requested &&
      requested !== "undefined" &&
      requested !== "null"
    ) {
      chatSessionId = cleanSessionId(requested);
    } else {
      const latestMsg = await conversationModel
        .findOne({ userId, conversationMode, ...scopeFilter(query) })
        .sort({ timestamp: -1, _id: -1 })
        .select("chatSessionId");
      chatSessionId = latestMsg?.chatSessionId || new mongoose.Types.ObjectId().toString();
    }

    const baseFilter = {
      userId,
      conversationMode,
      ...scope,
      ...sessionFilter(chatSessionId),
    };

    let queryFilter: Record<string, unknown> = baseFilter;
    if (hasCursor) {
      const cursorDoc = await conversationModel
        .findOne({ _id: beforeId, userId })
        .select("timestamp _id")
        .lean();
      if (cursorDoc) {
        queryFilter = {
          $and: [
            baseFilter,
            {
              $or: [
                { timestamp: { $lt: cursorDoc.timestamp } },
                { timestamp: cursorDoc.timestamp, _id: { $lt: cursorDoc._id } },
              ],
            },
          ],
        };
      }
    }

    const [total, rawRows, usage] = await Promise.all([
      conversationModel.countDocuments(baseFilter),
      conversationModel
        .find(queryFilter)
        .sort({ timestamp: -1, _id: -1 })
        .skip(skip)
        .limit(limit + 1),
      getUsage(user, conversationMode),
    ]);

    const hasMore = rawRows.length > limit;
    const newest = hasMore ? rawRows.slice(0, limit) : rawRows;

    const personaCache = new Map<string, Promise<PersonaLookupResult>>();
    const attachVoice = async (msg: any) => {
      const plain = typeof msg?.toObject === "function" ? msg.toObject() : { ...msg };
      if (plain.role !== "model") return plain;
      const { voice, speed } = await resolveVoice(user, plain, personaCache);
      return { ...plain, voice, voiceKey: `${voice}-${speed}` };
    };

    // Start an empty conversation with the mode's welcome message.
    if (newest.length === 0 && !hasCursor && page === 1) {
      const textScope = {
        characterName: scope.characterName,
        topic: scope.topic,
        scenario: scope.scenario,
      };
      const initialMessage = await conversationModel.create({
        userId: user._id,
        role: "model",
        conversationMode,
        content: WELCOME_TEMPLATES[conversationMode](textScope),
        chatSessionId,
        ...scope,
      });

      return res.status(200).json({
        status: true,
        message: SUCCESS_MESSAGES.INITIALBOTMESSAGE,
        data: [await attachVoice(initialMessage)],
        total: 1,
        hasMore: false,
        chatSessionId,
        usage,
      });
    }

    const messagesWithVoice = await Promise.all(newest.reverse().map((msg) => attachVoice(msg)));

    return res.status(200).json({
      status: true,
      message: SUCCESS_MESSAGES.OLDER_MESSAGE,
      data: messagesWithVoice, // oldest first
      total,
      hasMore,
      chatSessionId,
      usage,
    });
  } catch (error) {
    console.log(ERROR_MESSAGES?.CHAT_HISTORY_ERROR, error);
    res.status(500).json({
      status: false,
      message: ERROR_MESSAGES?.INTERNAL_SERVER_ERROR,
    });
  }
};

export default chatHistory;
