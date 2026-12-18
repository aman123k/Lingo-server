import { Request, Response } from "express";
import { User } from "../../model/userModel";
import { ERROR_MESSAGES } from "../../constants/messages";
import roleplayPrompt from "../../lib/prompts/roleplayPrompt";
import { Roleplay, roleplayModel } from "../../model/roleplayModel";
import { runConversation } from "../../lib/ai/runConversation";
import { isObjectId } from "../../lib/validate";

const roleplayService = async (req: Request, res: Response) => {
  try {
    const roleplayId = req.query.roleplayId;
    if (!isObjectId(roleplayId)) {
      return res.status(400).json({ status: false, message: "A valid roleplay ID is required" });
    }

    const roleplay = await roleplayModel.findById(roleplayId).lean<Roleplay>();
    if (!roleplay) {
      return res.status(404).json({ status: false, message: "Roleplay not found" });
    }

    return await runConversation(req, res, {
      mode: "roleplay",
      systemInstruction: roleplayPrompt(roleplay, req.user as User),
      fields: { roleplayId, scenario: roleplay.name },
      historyFilter: { roleplayId },
    });
  } catch (err) {
    console.error(ERROR_MESSAGES.CHAT_RESPONSE_ERROR, err);
    return res.status(500).json({ status: false, message: ERROR_MESSAGES.INTERNAL_SERVER_ERROR });
  }
};

export default roleplayService;
