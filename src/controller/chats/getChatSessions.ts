import { Request, Response } from "express";
import mongoose from "mongoose";
import { ERROR_MESSAGES } from "../../constants/messages";
import { conversationModel } from "../../model/conversationModel";
import { parseMode, scopeFilter } from "../../lib/chatScope";
import { SafeUser } from "../../lib/userCache";

const getChatSessions = async (req: Request, res: Response) => {
  try {
    const user = req.user as SafeUser;
    const query = req.query as Record<string, unknown>;

    const conversationMode = parseMode(query.mode);
    if (!conversationMode) {
      return res.status(400).json({ status: false, message: ERROR_MESSAGES.INVALID_MODE });
    }

    const filter = {
      userId: new mongoose.Types.ObjectId(user._id),
      conversationMode,
      ...scopeFilter(query),
    };

    // Group messages by chatSessionId; preview with the first USER message when there is one.
    const sessions = await conversationModel.aggregate([
      { $match: filter },
      { $sort: { timestamp: 1 } },
      {
        $group: {
          _id: "$chatSessionId",
          firstMessage: { $first: "$content" },
          userMessages: {
            $push: { $cond: [{ $eq: ["$role", "user"] }, "$content", null] },
          },
          latestTimestamp: { $last: "$timestamp" },
          characterName: { $first: "$characterName" },
          topic: { $first: "$topic" },
          scenario: { $first: "$scenario" },
        },
      },
      { $sort: { latestTimestamp: -1 } },
      { $limit: 100 },
      {
        $addFields: {
          firstUserMessage: {
            $arrayElemAt: [
              { $filter: { input: "$userMessages", cond: { $ne: ["$$this", null] } } },
              0,
            ],
          },
        },
      },
      { $project: { userMessages: 0 } },
    ]);

    const sessionList = sessions.map((s) => {
      let title: string = s.firstUserMessage || s.firstMessage || "New Conversation";
      if (title.length > 40) title = title.substring(0, 38) + "...";

      return {
        sessionId: s._id || "default",
        title,
        latestTimestamp: s.latestTimestamp,
        characterName: s.characterName,
        topic: s.topic,
        scenario: s.scenario,
      };
    });

    return res.status(200).json({
      status: true,
      message: "Chat sessions retrieved successfully",
      data: sessionList,
    });
  } catch (error) {
    console.error("Error retrieving chat sessions:", error);
    res.status(500).json({
      status: false,
      message: ERROR_MESSAGES.INTERNAL_SERVER_ERROR,
    });
  }
};

export default getChatSessions;
