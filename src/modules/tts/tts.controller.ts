import { Request, Response } from "express";
import { isObjectId } from "../../shared/validate";
import { conversationModel } from "../conversations/conversation.model";
import { splitForSpeech, synthesize } from "./kokoro.service";
import { resolveVoice } from "./voices";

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

    // `part=N` returns one sentence-sized piece so playback can start before the rest is made.
    // Without `part`, the whole message is returned as one file (older clients).
    let wavBuffer: Buffer;
    if (req.query.part !== undefined) {
      const partIndex = Number(req.query.part);
      const parts = splitForSpeech(message.content);
      if (!Number.isInteger(partIndex) || partIndex < 0 || partIndex >= parts.length) {
        return res.status(400).json({ status: false, message: "Invalid part" });
      }
      // Start the next part now so it is ready by the time this one finishes playing.
      const nextPart = parts[partIndex + 1];
      wavBuffer = await synthesize(parts[partIndex]!, { voice, speed: finalSpeed });
      if (nextPart) {
        synthesize(nextPart, { voice, speed: finalSpeed, priority: "low" }).catch(() => undefined);
      }
      res.setHeader("X-Tts-Parts", String(parts.length));
    } else {
      wavBuffer = await synthesize(message.content, { voice, speed: finalSpeed });
    }

    res.setHeader("Content-Type", "audio/wav");
    res.setHeader("Content-Length", String(wavBuffer.length));
    res.setHeader("Cache-Control", "private, max-age=31536000, immutable");
    res.setHeader("X-Voice", voice);
    res.setHeader("X-Voice-Key", `${voice}-${finalSpeed}`);
    res.setHeader("Access-Control-Expose-Headers", "X-Voice, X-Voice-Key, X-Tts-Parts");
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
