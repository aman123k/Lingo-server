/**
 * Translates one of the user's own chat messages into their translation language.
 * Translations are cached on the message (and cleared when the user changes language).
 */
import { Request, Response } from "express";
import { conversationModel } from "../conversations/conversation.model";
import { translationPrompt, wrapForTranslation } from "../../ai/prompts/translate.prompt";
import { generate } from "../../ai/genaiClient";
import { ERROR_MESSAGES, SUCCESS_MESSAGES } from "../../shared/constants/messages";
import { isObjectId } from "../../shared/validate";
import { SafeUser } from "../users/userCache.service";

const translateLanguage = async (req: Request, res: Response) => {
  try {
    const user = req.user as SafeUser;
    const id = req.query.chatId;

    const targetLanguage = user.translationLanguage;
    if (!targetLanguage) {
      return res
        .status(400)
        .json({ status: false, message: ERROR_MESSAGES.TRANSLATION_LANGUAGE_MISSING });
    }

    // Only the owner's messages can be translated.
    const conversation = isObjectId(id)
      ? await conversationModel.findOne({ _id: id, userId: user._id })
      : null;

    if (!conversation) {
      return res.status(404).json({
        status: false,
        message: ERROR_MESSAGES.CONVERSATION_NOT_FOUND,
      });
    }

    if (conversation.translatedContent) {
      return res.status(200).json({
        status: true,
        message: SUCCESS_MESSAGES.TRANSLATION_COMPLETED,
        data: conversation.translatedContent,
      });
    }

    let translatedText: string;
    try {
      translatedText = await generate(
        wrapForTranslation(conversation.content),
        translationPrompt(targetLanguage),
        "utility"
      );
    } catch (err) {
      console.error("Translation failed:", err);
      return res.status(503).json({ status: false, message: ERROR_MESSAGES.AI_BUSY });
    }

    // Strip tags in case the model echoed them back.
    translatedText = translatedText.replace(/<\/?text>/g, "").trim();

    conversation.translatedContent = translatedText;
    await conversation.save();

    res.status(200).json({
      status: true,
      message: SUCCESS_MESSAGES.TRANSLATION_COMPLETED,
      data: translatedText,
    });
  } catch (err) {
    console.log(err);
    res.status(500).json({
      status: false,
      message: ERROR_MESSAGES.INTERNAL_SERVER_ERROR,
    });
  }
};

export default translateLanguage;
