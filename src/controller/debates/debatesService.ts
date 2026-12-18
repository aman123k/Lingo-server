import { Request, Response } from "express";
import { User } from "../../model/userModel";
import { ERROR_MESSAGES } from "../../constants/messages";
import { debatePrompt } from "../../lib/prompts/debatePrompt";
import { Debate, debateModel } from "../../model/debateModel";
import { runConversation } from "../../lib/ai/runConversation";
import { isObjectId } from "../../lib/validate";

const debateService = async (req: Request, res: Response) => {
  try {
    const debateId = req.query.debateId;
    if (!isObjectId(debateId)) {
      return res.status(400).json({ status: false, message: "A valid debate ID is required" });
    }

    const debate = await debateModel.findById(debateId).lean<Debate>();
    if (!debate) {
      return res.status(404).json({ status: false, message: "Debate not found" });
    }

    return await runConversation(req, res, {
      mode: "debate",
      systemInstruction: debatePrompt(debate, req.user as User),
      fields: { debateId, topic: debate.name },
      historyFilter: { debateId },
    });
  } catch (err) {
    console.error(ERROR_MESSAGES.CHAT_RESPONSE_ERROR, err);
    return res.status(500).json({ status: false, message: ERROR_MESSAGES.INTERNAL_SERVER_ERROR });
  }
};

export default debateService;
