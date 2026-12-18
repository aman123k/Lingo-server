import { Request, Response } from "express";
import { User } from "../../model/userModel";
import { ERROR_MESSAGES } from "../../constants/messages";
import { Character, characterModel } from "../../model/characterModel";
import { characterPrompt } from "../../lib/prompts/characterPrompt";
import { runConversation } from "../../lib/ai/runConversation";
import { isObjectId } from "../../lib/validate";

const characterService = async (req: Request, res: Response) => {
  try {
    const characterId = req.query.characterId;
    if (!isObjectId(characterId)) {
      return res.status(400).json({ status: false, message: "A valid character ID is required" });
    }

    const character = await characterModel
      .findById(characterId)
      .lean<Character & { _id: unknown }>();
    if (!character) {
      return res.status(404).json({ status: false, message: "Character not found" });
    }

    return await runConversation(req, res, {
      mode: "character",
      systemInstruction: characterPrompt(character, req.user as User),
      fields: { characterName: character.name, characterId: character._id },
      historyFilter: { characterName: character.name },
    });
  } catch (err) {
    console.log(ERROR_MESSAGES.CHAT_RESPONSE_ERROR, err);
    res.status(500).json({ status: false, message: ERROR_MESSAGES.INTERNAL_SERVER_ERROR });
  }
};
export default characterService;
