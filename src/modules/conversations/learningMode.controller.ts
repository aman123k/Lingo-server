import { Request, Response } from "express";
import { User } from "../users/user.model";
import { ConversationMode } from "./conversation.model";
import { ERROR_MESSAGES } from "../../shared/constants/messages";
import { businessPrompt } from "../../ai/prompts/business.prompt";
import { negotiationPrompt } from "../../ai/prompts/negotiation.prompt";
import { presentationPrompt } from "../../ai/prompts/presentation.prompt";
import { vocabPrompt } from "../../ai/prompts/vocab.prompt";
import { storyPrompt } from "../../ai/prompts/story.prompt";
import { runConversation } from "./runConversation.service";

const PROMPTS: Partial<Record<ConversationMode, (user: User) => string>> = {
  business: businessPrompt,
  vocab: vocabPrompt,
  story: storyPrompt,
  negotiation: negotiationPrompt,
  presentation: presentationPrompt,
};

// Business, negotiation and presentation coaches, vocab arena and story builder.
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
