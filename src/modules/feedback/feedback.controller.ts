import { Request, Response } from "express";
import { conversationModel } from "../conversations/conversation.model";
import { generate } from "../../ai/genaiClient";
import {
  feedbackPrompt,
  isCorrectionNeeded,
  NO_CORRECTION,
} from "../../ai/prompts/feedback.prompt";
import { wrapForTranslation } from "../../ai/prompts/translate.prompt";
import { ERROR_MESSAGES, SUCCESS_MESSAGES } from "../../shared/constants/messages";
import { isObjectId } from "../../shared/validate";
import { SafeUser } from "../users/userCache.service";
import { awardXp } from "../progress/xp.service";

/**
 * Grammar feedback for one of the user's own messages. Results are cached on the message.
 */
const getFeedback = async (req: Request, res: Response) => {
  try {
    const user = req.user as SafeUser;
    const id = req.query.chatId;
    const { originalMessage } = req.body ?? {};

    // Only the owner's own (user-role) messages.
    let conversation = isObjectId(id)
      ? await conversationModel.findOne({ _id: id, userId: user._id, role: "user" })
      : null;

    // Fallback for messages whose id the client doesn't know yet.
    if (!conversation && typeof originalMessage === "string" && originalMessage.trim()) {
      conversation = await conversationModel
        .findOne({ userId: user._id, role: "user", content: originalMessage.trim() })
        .sort({ timestamp: -1 });
    }

    if (!conversation) {
      return res.status(404).json({
        status: false,
        message: ERROR_MESSAGES.CONVERSATION_NOT_FOUND,
      });
    }

    if (!conversation.correction) {
      let text: string;
      try {
        text = await generate(
          wrapForTranslation(conversation.content),
          feedbackPrompt(),
          "utility"
        );
      } catch (err) {
        console.error("Feedback generation failed:", err);
        return res.status(503).json({ status: false, message: ERROR_MESSAGES.AI_BUSY });
      }

      const corrected = text
        .match(/Corrected sentence:\s*([\s\S]*?)(?=\n\s*Feedback:|$)/i)?.[1]
        ?.trim();
      const feedback = text.match(/Feedback:\s*([\s\S]*)/i)?.[1]?.trim();

      conversation.correction = corrected || NO_CORRECTION;
      if (feedback) conversation.feedback = feedback;
      await conversation.save();
    }

    const isCorrect = !isCorrectionNeeded(conversation.content, conversation.correction);
    if (isCorrect) {
      await awardXp(user._id, "mistake_free", 3, String(conversation._id)).catch(() => null);
    }

    res.status(200).json({
      status: true,
      message: SUCCESS_MESSAGES.FEEDBACK_AND_CORRECTION_SUCCESS,
      data: {
        id: conversation._id,
        correction: conversation.correction,
        feedback: conversation.feedback ?? "",
        isCorrect,
      },
    });
  } catch (err) {
    console.log(err);
    res.status(500).json({
      status: false,
      message: ERROR_MESSAGES?.INTERNAL_SERVER_ERROR,
    });
  }
};
export default getFeedback;
