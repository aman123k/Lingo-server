import { Request, Response } from "express";
import mongoose from "mongoose";
import { conversationModel } from "../../model/conversationModel";
import { ERROR_MESSAGES, SUCCESS_MESSAGES } from "../../constants/messages";
import { WELCOME_TEMPLATES } from "../../lib/templates/welcomeTemplate";
import { parseMode, scopeFilter, sessionFilter } from "../../lib/chatScope";
import { cleanSessionId } from "../../lib/validate";
import { getUsage } from "../../lib/ai/runConversation";
import { SafeUser } from "../../lib/userCache";
import { resolveVoice, PersonaLookupResult } from "../../lib/tts/voices";

const chatHistory = async (req: Request, res: Response) => {
  try {
    const user = req.user as SafeUser;
    const query = req.query as Record<string, unknown>;
    const userId = new mongoose.Types.ObjectId(user._id);

    const conversationMode = parseMode(query.mode) ?? "chat";
    const scope = scopeFilter(query, { includeText: true });

    // Pagination (page size capped so one request can't pull the whole history).
    const limit = Math.min(Math.max(parseInt(String(query.limit)) || 20, 1), 50);
    const page = Math.max(parseInt(String(query.page)) || 1, 1);
    const skip = (page - 1) * limit;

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
        .sort({ timestamp: -1 })
        .select("chatSessionId");
      chatSessionId = latestMsg?.chatSessionId || new mongoose.Types.ObjectId().toString();
    }

    const filter = {
      userId,
      conversationMode,
      ...scope,
      ...sessionFilter(chatSessionId),
    };

    const [total, newest, usage] = await Promise.all([
      conversationModel.countDocuments(filter),
      conversationModel.find(filter).sort({ timestamp: -1 }).skip(skip).limit(limit),
      getUsage(user, conversationMode),
    ]);

    const personaCache = new Map<string, Promise<PersonaLookupResult>>();
    const attachVoice = async (msg: any) => {
      const plain = typeof msg?.toObject === "function" ? msg.toObject() : { ...msg };
      if (plain.role !== "model") return plain;
      const { voice, speed } = await resolveVoice(user, plain, personaCache);
      return { ...plain, voice, voiceKey: `${voice}-${speed}` };
    };

    // Start an empty conversation with the mode's welcome message.
    if (newest.length === 0 && page === 1) {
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
