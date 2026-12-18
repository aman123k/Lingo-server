import { Request, Response } from "express";
import { effectivePlan, FEATURE_LIMITS } from "../../shared/plans";
import { isObjectId } from "../../shared/validate";
import { getVoiceGender, isVoiceId } from "../tts/voices";
import { SafeUser } from "../users/userCache.service";
import { characterModel } from "./character.model";

const VALID_GENDERS = new Set(["male", "female", "neutral"]);

const cleanStringList = (val: unknown, maxItems: number): string[] => {
  if (!Array.isArray(val)) return [];
  return val
    .map((item) => (typeof item === "string" ? item.trim().slice(0, 40) : ""))
    .filter(Boolean)
    .slice(0, maxItems);
};

export const createCharacter = async (req: Request, res: Response) => {
  const user = req.user as SafeUser;
  const plan = effectivePlan(user);
  const limit = FEATURE_LIMITS.customCharacters[plan];

  if (limit === 0) {
    return res.status(403).json({
      status: false,
      isLimitReached: true,
      plan,
      usage: { used: 0, limit: 0 },
      message: "Upgrade to Gold or Platinum to create custom characters.",
    });
  }

  try {
    const existingCount = await characterModel.countDocuments({ ownerId: user._id });
    if (Number.isFinite(limit) && existingCount >= limit) {
      return res.status(403).json({
        status: false,
        isLimitReached: true,
        plan,
        usage: { used: existingCount, limit },
        message: `You have reached your limit of ${limit} custom characters.`,
      });
    }

    const { name, role, personalityTraits, backstory, interests, gender, voice } = req.body || {};

    if (typeof name !== "string" || name.trim().length < 2 || name.trim().length > 60) {
      return res.status(400).json({ status: false, message: "Name must be 2–60 characters." });
    }
    if (typeof role !== "string" || role.trim().length < 2 || role.trim().length > 80) {
      return res.status(400).json({ status: false, message: "Role must be 2–80 characters." });
    }
    const traits = cleanStringList(personalityTraits, 5);
    if (traits.length < 3 || traits.length > 5) {
      return res.status(400).json({
        status: false,
        message: "Please choose 3 to 5 personality traits.",
      });
    }
    if (
      typeof backstory !== "string" ||
      backstory.trim().length < 10 ||
      backstory.trim().length > 400
    ) {
      return res.status(400).json({
        status: false,
        message: "Backstory must be 10–400 characters.",
      });
    }
    const cleanedInterests = cleanStringList(interests, 6);
    if (cleanedInterests.length < 1) {
      return res.status(400).json({
        status: false,
        message: "Please add at least 1 interest.",
      });
    }
    if (!isVoiceId(voice)) {
      return res.status(400).json({ status: false, message: "Please select a valid voice." });
    }
    const voiceGender = getVoiceGender(voice);
    const cleanGender: "male" | "female" | "neutral" = VALID_GENDERS.has(gender)
      ? gender
      : (voiceGender ?? "neutral");
    if (
      (cleanGender === "male" || cleanGender === "female") &&
      voiceGender &&
      voiceGender !== cleanGender
    ) {
      return res.status(400).json({
        status: false,
        message: `Voice "${voice}" does not match gender "${cleanGender}".`,
      });
    }

    const created = await characterModel.create({
      ownerId: user._id,
      name: name.trim(),
      role: role.trim(),
      personalityTraits: traits,
      backstory: backstory.trim(),
      interests: cleanedInterests,
      imageUrl: "",
      gender: cleanGender,
      voice,
      voiceProfile: { voice, speed: 1.0 },
      voiceLocked: true,
    });

    return res.status(201).json({ status: true, data: created });
  } catch (err: any) {
    if (err?.code === 11000) {
      return res.status(409).json({
        status: false,
        message: "You already have a character with this name.",
      });
    }
    console.error("Create character failed:", err);
    return res.status(500).json({ status: false, message: "Could not create character" });
  }
};

export const updateCharacter = async (req: Request, res: Response) => {
  const user = req.user as SafeUser;
  const { id } = req.params;

  if (!isObjectId(id)) {
    return res.status(400).json({ status: false, message: "Invalid character id" });
  }

  try {
    const doc = await characterModel.findOne({ _id: id, ownerId: user._id });
    if (!doc) {
      return res.status(404).json({ status: false, message: "Character not found" });
    }

    const { name, role, personalityTraits, backstory, interests, gender, voice } = req.body || {};

    if (name !== undefined) {
      if (typeof name !== "string" || name.trim().length < 2 || name.trim().length > 60) {
        return res.status(400).json({ status: false, message: "Name must be 2–60 characters." });
      }
      doc.name = name.trim();
    }
    if (role !== undefined) {
      if (typeof role !== "string" || role.trim().length < 2 || role.trim().length > 80) {
        return res.status(400).json({ status: false, message: "Role must be 2–80 characters." });
      }
      doc.role = role.trim();
    }
    if (personalityTraits !== undefined) {
      const traits = cleanStringList(personalityTraits, 5);
      if (traits.length < 3 || traits.length > 5) {
        return res.status(400).json({
          status: false,
          message: "Please choose 3 to 5 personality traits.",
        });
      }
      doc.personalityTraits = traits;
    }
    if (backstory !== undefined) {
      if (
        typeof backstory !== "string" ||
        backstory.trim().length < 10 ||
        backstory.trim().length > 400
      ) {
        return res.status(400).json({
          status: false,
          message: "Backstory must be 10–400 characters.",
        });
      }
      doc.backstory = backstory.trim();
    }
    if (interests !== undefined) {
      const cleanedInterests = cleanStringList(interests, 6);
      if (cleanedInterests.length < 1) {
        return res.status(400).json({ status: false, message: "Please add at least 1 interest." });
      }
      doc.interests = cleanedInterests;
    }
    if (gender !== undefined) {
      if (!VALID_GENDERS.has(gender)) {
        return res.status(400).json({ status: false, message: "Invalid gender." });
      }
      doc.gender = gender;
    }
    if (voice !== undefined) {
      if (!isVoiceId(voice)) {
        return res.status(400).json({ status: false, message: "Invalid voice." });
      }
      doc.voice = voice;
      doc.voiceProfile = { voice, speed: 1.0 };
    }

    const finalGender = doc.gender;
    const finalVoice = doc.voice;
    if ((finalGender === "male" || finalGender === "female") && finalVoice) {
      const voiceGender = getVoiceGender(finalVoice);
      if (voiceGender && voiceGender !== finalGender) {
        return res.status(400).json({
          status: false,
          message: `Voice "${finalVoice}" does not match gender "${finalGender}".`,
        });
      }
    }

    await doc.save();
    return res.status(200).json({ status: true, data: doc });
  } catch (err: any) {
    if (err?.code === 11000) {
      return res.status(409).json({
        status: false,
        message: "You already have a character with this name.",
      });
    }
    console.error("Update character failed:", err);
    return res.status(500).json({ status: false, message: "Could not update character" });
  }
};

export const deleteCharacter = async (req: Request, res: Response) => {
  const user = req.user as SafeUser;
  const { id } = req.params;

  if (!isObjectId(id)) {
    return res.status(400).json({ status: false, message: "Invalid character id" });
  }

  try {
    const deleted = await characterModel.findOneAndDelete({ _id: id, ownerId: user._id });
    if (!deleted) {
      return res.status(404).json({ status: false, message: "Character not found" });
    }
    return res.status(200).json({ status: true, message: "Character deleted" });
  } catch (err) {
    console.error("Delete character failed:", err);
    return res.status(500).json({ status: false, message: "Could not delete character" });
  }
};
