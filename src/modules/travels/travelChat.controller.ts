import { Request, Response } from "express";
import { User } from "../users/user.model";
import { ERROR_MESSAGES } from "../../shared/constants/messages";
import { travelPrompt } from "../../ai/prompts/travel.prompt";
import { Travel, travelModel } from "./travel.model";
import { runConversation } from "../conversations/runConversation.service";
import { isObjectId } from "../../shared/validate";

const travelsService = async (req: Request, res: Response) => {
  try {
    const travelId = req.query.travelId;
    if (!isObjectId(travelId)) {
      return res.status(400).json({ status: false, message: "A valid travel ID is required" });
    }

    const travel = await travelModel.findById(travelId).lean<Travel>();
    if (!travel) {
      return res.status(404).json({ status: false, message: "Travel scenario not found" });
    }

    return await runConversation(req, res, {
      mode: "travel",
      systemInstruction: travelPrompt(travel, req.user as User),
      fields: { travelId, scenario: travel.name },
      historyFilter: { travelId },
    });
  } catch (err) {
    console.error(ERROR_MESSAGES.CHAT_RESPONSE_ERROR, err);
    return res.status(500).json({ status: false, message: ERROR_MESSAGES.INTERNAL_SERVER_ERROR });
  }
};

export default travelsService;
