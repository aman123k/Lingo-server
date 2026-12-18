import { Request, Response } from "express";
import { isObjectId } from "../../lib/validate";
import { conversationModel } from "../../model/conversationModel";
import { synthesize } from "../../lib/tts/kokoro";
import { resolveVoice } from "../../lib/tts/voices";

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
      .select("content conversationMode characterId roleplayId debateId travelId topic scenario")
      .lean();

    if (!message || !message.content) {
      return res.status(404).json({
        status: false,
        message: "Message not found",
      });
    }

    const isSlow = req.query.slow === "1" || req.query.slow === "true";
    const { voice, speed } = await resolveVoice(req.user, message);
    const finalSpeed = isSlow ? 0.8 : speed;
    const wavBuffer = await synthesize(message.content, { voice, speed: finalSpeed });

    res.setHeader("Content-Type", "audio/wav");
    res.setHeader("Content-Length", String(wavBuffer.length));
    res.setHeader("Cache-Control", "private, max-age=31536000, immutable");
    res.setHeader("X-Voice", voice);
    res.setHeader("X-Voice-Key", `${voice}-${finalSpeed}`);
    res.setHeader("Access-Control-Expose-Headers", "X-Voice, X-Voice-Key");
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
