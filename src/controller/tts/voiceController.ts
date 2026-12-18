import { Request, Response } from "express";
import { ERROR_MESSAGES, SUCCESS_MESSAGES } from "../../constants/messages";
import { effectivePlan } from "../../lib/plans";
import { synthesize } from "../../lib/tts/kokoro";
import {
  DEFAULT_VOICE,
  isValidSpeed,
  isVoiceId,
  VOICES,
} from "../../lib/tts/voices";
import { invalidateUserCache } from "../../lib/userCache";
import { userModel } from "../../model/userModel";

const PREVIEW_TEXT = "Hi! I'm your Lingo tutor. Let's practise together.";

export const getVoices = async (req: Request, res: Response) => {
  const plan = effectivePlan(req.user);
  const canCustomize = plan === "gold" || plan === "platinum";
  const prefs = req.user?.voicePreferences || {};

  return res.status(200).json({
    status: true,
    voices: VOICES,
    preferences: {
      tutorVoice: isVoiceId(prefs.tutorVoice) ? prefs.tutorVoice : DEFAULT_VOICE,
      speed: isValidSpeed(prefs.speed) ? prefs.speed : 1.0,
      characterVoices: prefs.characterVoices !== false,
    },
    canCustomize,
  });
};

export const updateUserVoice = async (req: Request, res: Response) => {
  const plan = effectivePlan(req.user);
  if (plan !== "gold" && plan !== "platinum") {
    return res.status(403).json({
      status: false,
      message: ERROR_MESSAGES.VOICE_PAID_ONLY,
      isLimitReached: true,
    });
  }

  const { tutorVoice, speed, characterVoices } = req.body ?? {};
  const updates: Record<string, unknown> = {};

  if (tutorVoice !== undefined) {
    if (!isVoiceId(tutorVoice)) {
      return res.status(400).json({
        status: false,
        message: ERROR_MESSAGES.INVALID_VOICE,
      });
    }
    updates["voicePreferences.tutorVoice"] = tutorVoice;
  }

  if (speed !== undefined) {
    const parsedSpeed = typeof speed === "string" ? Number(speed) : speed;
    if (!isValidSpeed(parsedSpeed)) {
      return res.status(400).json({
        status: false,
        message: ERROR_MESSAGES.INVALID_SPEED,
      });
    }
    updates["voicePreferences.speed"] = parsedSpeed;
  }

  if (characterVoices !== undefined) {
    if (typeof characterVoices !== "boolean") {
      return res.status(400).json({
        status: false,
        message: ERROR_MESSAGES.INVALID_CHARACTER_VOICES,
      });
    }
    updates["voicePreferences.characterVoices"] = characterVoices;
  }

  if (Object.keys(updates).length === 0) {
    return res.status(400).json({
      status: false,
      message: ERROR_MESSAGES.INVALID_VOICE,
    });
  }

  try {
    const updated = await userModel
      .findByIdAndUpdate(
        req.user._id,
        { $set: updates },
        { new: true }
      )
      .select("voicePreferences")
      .lean();

    if (!updated) {
      return res.status(404).json({
        status: false,
        message: ERROR_MESSAGES.USER_NOT_FOUND,
      });
    }

    await invalidateUserCache(req.user._id);

    const prefs = updated.voicePreferences || {};
    return res.status(200).json({
      status: true,
      message: SUCCESS_MESSAGES.VOICE_UPDATED,
      preferences: {
        tutorVoice: isVoiceId(prefs.tutorVoice) ? prefs.tutorVoice : DEFAULT_VOICE,
        speed: isValidSpeed(prefs.speed) ? prefs.speed : 1.0,
        characterVoices: prefs.characterVoices !== false,
      },
    });
  } catch (err) {
    console.error("Failed to update user voice preferences:", err);
    return res.status(500).json({
      status: false,
      message: ERROR_MESSAGES.UPDATE_USER_ERROR,
    });
  }
};

export const previewVoice = async (req: Request, res: Response) => {
  const { voice } = req.query;

  if (!isVoiceId(voice)) {
    return res.status(400).json({
      status: false,
      message: ERROR_MESSAGES.INVALID_VOICE,
    });
  }

  try {
    const wavBuffer = await synthesize(PREVIEW_TEXT, { voice, speed: 1.0 });

    res.setHeader("Content-Type", "audio/wav");
    res.setHeader("Content-Length", String(wavBuffer.length));
    res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
    res.setHeader("X-Voice", voice);
    return res.status(200).send(wavBuffer);
  } catch (err) {
    console.error("Voice preview failed:", err);
    return res.status(503).json({
      status: false,
      message: "TTS generation unavailable",
    });
  }
};
