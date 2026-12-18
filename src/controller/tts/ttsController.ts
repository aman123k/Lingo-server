import { Request, Response } from "express";
import { isObjectId } from "../../lib/validate";
import { conversationModel } from "../../model/conversationModel";
import { synthesize } from "../../lib/tts/kokoro";

/**
 * Generates (or serves cached) WAV speech for an owned AI model message.
 * Only speaks stored `message.content` — never arbitrary text from the request.
 */
const getTtsAudio = async (req: Request, res: Response) => {
  const { messageId } = req.query;

  if (!isObjectId(messageId)) {
    return res.status(400).json({
      status: false,
      message: "Invalid messageId",
    });
  }

  try {
    const message = await conversationModel
      .findOne({
        _id: messageId,
        userId: req.user._id,
        role: "model",
      })
      .select("content")
      .lean();

    if (!message || !message.content) {
      return res.status(404).json({
        status: false,
        message: "Message not found",
      });
    }

    const wavBuffer = await synthesize(message.content);

    res.setHeader("Content-Type", "audio/wav");
    res.setHeader("Content-Length", String(wavBuffer.length));
    res.setHeader("Cache-Control", "private, max-age=31536000, immutable");
    return res.status(200).send(wavBuffer);
  } catch (err) {
    console.error("TTS generation failed:", err);
    return res.status(503).json({
      status: false,
      message: "TTS generation unavailable",
    });
  }
};

export default getTtsAudio;
