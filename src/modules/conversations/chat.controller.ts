import { Request, Response } from "express";
import { User } from "../users/user.model";
import { userInformationPrompt } from "../../ai/prompts/chat.prompt";
import { runConversation } from "./runConversation.service";
import { ERROR_MESSAGES } from "../../shared/constants/messages";

// Natural chat with Jennifer.
const chatService = async (req: Request, res: Response) => {
  try {
    return await runConversation(req, res, {
      mode: "chat",
      systemInstruction: userInformationPrompt(req.user as User),
    });
  } catch (err) {
    console.log(ERROR_MESSAGES.CHAT_RESPONSE_ERROR, err);
    res.status(500).json({ status: false, message: ERROR_MESSAGES.INTERNAL_SERVER_ERROR });
  }
};
export default chatService;
