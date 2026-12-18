import { Request, Response } from "express";
import mongoose from "mongoose";
import { ERROR_MESSAGES } from "../../shared/constants/messages";
import { conversationModel } from "./conversation.model";
import { parseMode, scopeFilter, sessionFilter } from "./chatScope";
import { cleanSessionId } from "../../shared/validate";
import { SafeUser } from "../users/userCache.service";

const clearChat = async (req: Request, res: Response) => {
  try {
    const user = req.user as SafeUser;
    const query = req.query as Record<string, unknown>;

    // An unknown mode is rejected instead of silently clearing the general chat.
    const conversationMode = parseMode(query.mode);
    if (!conversationMode) {
      return res.status(400).json({ status: false, message: ERROR_MESSAGES.INVALID_MODE });
    }

    const filter: Record<string, unknown> = {
      userId: new mongoose.Types.ObjectId(user._id),
      conversationMode,
      ...scopeFilter(query, { includeText: true }),
    };

    if (query.sessionId) {
      Object.assign(filter, sessionFilter(cleanSessionId(query.sessionId)));
    }

    await conversationModel.deleteMany(filter);

    return res.status(200).json({
      status: true,
      message: "Chat history cleared successfully",
    });
  } catch (error) {
    console.error("Error clearing chat history:", error);
    res.status(500).json({
      status: false,
      message: ERROR_MESSAGES.INTERNAL_SERVER_ERROR,
    });
  }
};

export default clearChat;
