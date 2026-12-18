import { Request, Response } from "express";
import { User } from "../users/user.model";
import { ERROR_MESSAGES } from "../../shared/constants/messages";
import { debatePrompt } from "../../ai/prompts/debate.prompt";
import { Debate, debateModel } from "./debate.model";
import { runConversation } from "../conversations/runConversation.service";
import { isObjectId } from "../../shared/validate";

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
