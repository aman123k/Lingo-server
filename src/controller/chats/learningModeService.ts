import { Request, Response } from "express";
import { User } from "../../model/userModel";
import { ConversationMode } from "../../model/conversationModel";
import { ERROR_MESSAGES } from "../../constants/messages";
import { businessPrompt } from "../../lib/prompts/businessPrompt";
import { vocabPrompt } from "../../lib/prompts/vocabPrompt";
import { storyPrompt } from "../../lib/prompts/storyPrompt";
import { runConversation } from "../../lib/ai/runConversation";

const PROMPTS: Partial<Record<ConversationMode, (user: User) => string>> = {
  business: businessPrompt,
  vocab: vocabPrompt,
  story: storyPrompt,
};

// Business coach, vocab arena and story builder.
const learningModeService = async (req: Request, res: Response) => {
  try {
    const mode = req.query.mode as ConversationMode;
    const buildPrompt = typeof mode === "string" ? PROMPTS[mode] : undefined;

    if (!buildPrompt) {
      return res.status(400).json({ status: false, message: ERROR_MESSAGES.INVALID_MODE });
    }

    return await runConversation(req, res, {
      mode,
      systemInstruction: buildPrompt(req.user as User),
    });
  } catch (err) {
    console.error(ERROR_MESSAGES.CHAT_RESPONSE_ERROR, err);
    return res.status(500).json({ status: false, message: ERROR_MESSAGES.INTERNAL_SERVER_ERROR });
  }
};

export default learningModeService;
