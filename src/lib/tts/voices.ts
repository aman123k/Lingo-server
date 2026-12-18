import mongoose from "mongoose";
import { characterModel } from "../../model/characterModel";
import { debateModel } from "../../model/debateModel";
import { roleplayModel } from "../../model/roleplayModel";
import { travelModel } from "../../model/travelModel";
import { effectivePlan } from "../plans";
import { ConversationMode } from "../../model/conversationModel";

export type VoiceAge = "young" | "adult" | "mature";
export type VoiceEnergy = "calm" | "neutral" | "energetic";
export type VoiceWarmth = "warm" | "neutral" | "crisp";
export type PersonaGender = "male" | "female" | "neutral";

export interface VoiceOption {
  id: string;
  label: string;
  gender: "female" | "male";
  accent: "US" | "UK";
  description: string;
  age: VoiceAge;
  energy: VoiceEnergy;
  warmth: VoiceWarmth;
  /** Kokoro-js official overallGrade from VOICES.md / kokoro.cjs */
  grade: string;
}

/**
 * Kokoro v1.0 voice catalog.
 * Grades and traits are from the official kokoro-js voice table (kokoro.cjs / VOICES.md):
 * - af_heart (Grade A, ❤️), af_bella (Grade A-, 🔥), af_nicole (Grade B-, 🎧),
 *   af_sarah (Grade C+), af_sky (Grade C-),
 *   am_michael (Grade C+), am_fenrir (Grade C+), am_puck (Grade C+), am_adam (Grade F+),
 *   bf_emma (Grade B-, 🚺), bf_isabella (Grade C), bm_george (Grade C), bm_lewis (Grade D+).
 */
export const VOICES: VoiceOption[] = [
  {
    id: "af_heart",
    label: "Heart",
    gender: "female",
    accent: "US",
    description: "Warm, natural American English tutor",
    age: "adult",
    energy: "calm",
    warmth: "warm",
    grade: "A",
  },
  {
    id: "af_bella",
    label: "Bella",
    gender: "female",
    accent: "US",
    description: "Expressive and friendly American voice",
    age: "young",
    energy: "energetic",
    warmth: "warm",
    grade: "A-",
  },
  {
    id: "af_nicole",
    label: "Nicole",
    gender: "female",
    accent: "US",
    description: "Calm, clear studio-style American voice",
    age: "adult",
    energy: "calm",
    warmth: "crisp",
    grade: "B-",
  },
  {
    id: "af_sarah",
    label: "Sarah",
    gender: "female",
    accent: "US",
    description: "Conversational and articulate American voice",
    age: "adult",
    energy: "neutral",
    warmth: "warm",
    grade: "C+",
  },
  {
    id: "af_sky",
    label: "Sky",
    gender: "female",
    accent: "US",
    description: "Bright, upbeat American voice",
    age: "young",
    energy: "energetic",
    warmth: "warm",
    grade: "C-",
  },
  {
    id: "am_michael",
    label: "Michael",
    gender: "male",
    accent: "US",
    description: "Confident, measured American male voice",
    age: "mature",
    energy: "calm",
    warmth: "crisp",
    grade: "C+",
  },
  {
    id: "am_fenrir",
    label: "Fenrir",
    gender: "male",
    accent: "US",
    description: "Rich, energetic American male voice",
    age: "adult",
    energy: "energetic",
    warmth: "crisp",
    grade: "C+",
  },
  {
    id: "am_puck",
    label: "Puck",
    gender: "male",
    accent: "US",
    description: "Light, lively American male voice",
    age: "young",
    energy: "energetic",
    warmth: "warm",
    grade: "C+",
  },
  {
    id: "am_adam",
    label: "Adam",
    gender: "male",
    accent: "US",
    description: "Deep, steady American male voice",
    age: "mature",
    energy: "calm",
    warmth: "neutral",
    grade: "F+",
  },
  {
    id: "bf_emma",
    label: "Emma",
    gender: "female",
    accent: "UK",
    description: "Crisp, welcoming British female voice",
    age: "adult",
    energy: "neutral",
    warmth: "crisp",
    grade: "B-",
  },
  {
    id: "bf_isabella",
    label: "Isabella",
    gender: "female",
    accent: "UK",
    description: "Polished, gentle British female voice",
    age: "adult",
    energy: "calm",
    warmth: "warm",
    grade: "C",
  },
  {
    id: "bm_george",
    label: "George",
    gender: "male",
    accent: "UK",
    description: "Classic, articulate British male voice",
    age: "mature",
    energy: "calm",
    warmth: "crisp",
    grade: "C",
  },
  {
    id: "bm_lewis",
    label: "Lewis",
    gender: "male",
    accent: "UK",
    description: "Relaxed, friendly British male voice",
    age: "adult",
    energy: "neutral",
    warmth: "warm",
    grade: "D+",
  },
];

export type VoiceId = (typeof VOICES)[number]["id"];

export const DEFAULT_VOICE: VoiceId = "af_heart";

export const MODE_DEFAULT_VOICES: Record<ConversationMode, VoiceId> = {
  chat: "af_heart",
  business: "af_heart",
  vocab: "af_heart",
  story: "af_heart",
  travel: "bf_emma",
  debate: "am_michael",
  roleplay: "af_sarah",
  character: "af_bella",
};

export const SPEEDS = [0.8, 0.9, 1.0, 1.1, 1.2] as const;

const VOICE_MAP = new Map<string, VoiceOption>(VOICES.map((v) => [v.id, v]));

export const isVoiceId = (x: unknown): x is VoiceId =>
  typeof x === "string" && VOICE_MAP.has(x);

export const isValidSpeed = (x: unknown): x is (typeof SPEEDS)[number] =>
  typeof x === "number" && (SPEEDS as readonly number[]).includes(x);

export const clampPersonaSpeed = (speed: number): number =>
  Math.round(Math.max(0.85, Math.min(1.15, speed)) * 100) / 100;

export const getVoiceGender = (
  voiceId: string
): "male" | "female" | null => {
  const fromCatalog = VOICE_MAP.get(voiceId);
  if (fromCatalog) return fromCatalog.gender;
  if (voiceId.startsWith("am_") || voiceId.startsWith("bm_")) return "male";
  if (voiceId.startsWith("af_") || voiceId.startsWith("bf_")) return "female";
  return null;
};

const GRADE_BONUS: Record<string, number> = {
  A: 4,
  "A-": 3.5,
  "B-": 3,
  "C+": 2.5,
  C: 2,
  "C-": 1.5,
  "D+": 1,
  "F+": 0,
};

export interface PersonaInput {
  name?: string;
  role?: string;
  speakingStyle?: string;
  personalityTraits?: string[];
  backstory?: string;
  description?: string;
  perspective?: string;
  gender?: PersonaGender;
}

/**
 * Scores every voice matching `persona.gender` against the persona's traits, role,
 * speakingStyle, and backstory, returning `{ voice, speed, reasons }`.
 * `roundRobinCounters` spreads equal-scoring candidates across personas.
 */
export const pickVoiceForPersona = (
  persona: PersonaInput,
  roundRobinCounters?: Map<string, number>
): { voice: VoiceId; speed: number; reasons: string[] } => {
  const text = [
    persona.name,
    persona.role,
    persona.speakingStyle,
    ...(persona.personalityTraits || []),
    persona.backstory,
    persona.description,
    persona.perspective,
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();

  const desiredAges = new Set<VoiceAge>();
  const desiredEnergies = new Set<VoiceEnergy>();
  const desiredWarmths = new Set<VoiceWarmth>();
  let desiredAccent: "US" | "UK" | null = null;
  const reasons: string[] = [];
  const speedAdjustments: number[] = [];

  if (
    /\b(wise|elderly|professor|grandfather|grandmother|sage|philosophical|ancient|all-father|saint|monk|mystical|meditative|polymath)\b/i.test(
      text
    )
  ) {
    desiredAges.add("mature");
    desiredEnergies.add("calm");
    speedAdjustments.push(0.9);
    reasons.push("wise/mature -> mature+calm @0.9");
  }

  if (
    /\b(cheerful|energetic|young|student|jolly|playful|youthful|upbeat|spirited|enthusiastic|lively)\b/i.test(
      text
    )
  ) {
    desiredAges.add("young");
    desiredEnergies.add("energetic");
    speedAdjustments.push(1.05);
    reasons.push("cheerful/young -> young+energetic @1.05");
  }

  if (
    /\b(formal|british|london|oxford|heathrow|aristocrat|gentleman|lady|queen|king|sir|lord|duke|holmes|sherlock|shakespeare|polite|dignified|royal|maratha|noble)\b/i.test(
      text
    )
  ) {
    desiredAccent = "UK";
    desiredWarmths.add("crisp");
    speedAdjustments.push(0.95);
    reasons.push("formal/UK -> UK+crisp @0.95");
  }

  if (
    /\b(friendly|coach|teacher|kind|caring|generous|compassionate|helpful|guide|warm|devout|hopeful)\b/i.test(
      text
    )
  ) {
    desiredWarmths.add("warm");
    speedAdjustments.push(1.0);
    reasons.push("friendly/warm -> warm @1.0");
  }

  if (
    /\b(villain|stern|strict|ruthless|dangerous|fierce|vengeful|cold|manipulative|narcissistic|warrior|powerful|mighty|commander|strategic|disciplined)\b/i.test(
      text
    )
  ) {
    desiredWarmths.add("crisp");
    desiredEnergies.add("calm");
    speedAdjustments.push(0.9);
    reasons.push("stern/powerful -> crisp+calm @0.9");
  }

  const speed = clampPersonaSpeed(
    speedAdjustments.length > 0
      ? speedAdjustments.reduce((a, b) => a + b, 0) / speedAdjustments.length
      : 1.0
  );

  const allowedGenders =
    persona.gender === "male" || persona.gender === "female"
      ? [persona.gender]
      : ["female", "male"];

  const candidates = VOICES.filter((v) => allowedGenders.includes(v.gender));

  const scored = candidates.map((v) => {
    let score = GRADE_BONUS[v.grade] ?? 1;
    if (desiredAges.has(v.age)) score += 3;
    if (desiredEnergies.has(v.energy)) score += 3;
    if (desiredWarmths.has(v.warmth)) score += 3;
    if (desiredAccent && v.accent === desiredAccent) score += 4;
    return { voice: v, score };
  });

  scored.sort((a, b) => b.score - a.score);
  const topScore = scored[0]?.score ?? 0;
  const tied = scored.filter((s) => topScore - s.score <= 0.5);
  const bucketKey = `${persona.gender || "neutral"}:${reasons.join("|")}`;
  const count = roundRobinCounters?.get(bucketKey) ?? 0;
  roundRobinCounters?.set(bucketKey, count + 1);
  const chosen = tied[count % tied.length]!.voice;

  if (reasons.length === 0) {
    reasons.push(`default quality match (${chosen.grade})`);
  }

  return { voice: chosen.id, speed, reasons };
};

export interface VoicePreferences {
  tutorVoice?: string;
  speed?: number;
  characterVoices?: boolean;
}

interface VoiceUser {
  subscriptionPlan?: string;
  subscriptionExpiresAt?: Date | string | null;
  isGuest?: boolean;
  voicePreferences?: VoicePreferences;
}

interface VoiceMessage {
  conversationMode?: ConversationMode | string;
  characterId?: mongoose.Types.ObjectId | string | null;
  roleplayId?: mongoose.Types.ObjectId | string | null;
  debateId?: mongoose.Types.ObjectId | string | null;
  travelId?: mongoose.Types.ObjectId | string | null;
  topic?: string | null;
  scenario?: string | null;
}

const PERSONA_MODES = new Set<string>(["character", "roleplay", "debate"]);

interface PersonaLookupResult {
  voice: VoiceId | null;
  speed: number | null;
  gender: PersonaGender | null;
}

const lookupPersona = async (
  message: VoiceMessage
): Promise<PersonaLookupResult> => {
  const mode = message.conversationMode;
  let doc: {
    voice?: string;
    voiceProfile?: { voice?: string; speed?: number };
    gender?: PersonaGender;
  } | null = null;

  const fields = "voice voiceProfile gender";

  if (mode === "character" && message.characterId) {
    doc = await characterModel
      .findById(message.characterId)
      .select(fields)
      .lean();
  } else if (mode === "roleplay") {
    if (message.roleplayId) {
      doc = await roleplayModel
        .findById(message.roleplayId)
        .select(fields)
        .lean();
    } else if (message.scenario) {
      doc = await roleplayModel
        .findOne({ name: message.scenario })
        .select(fields)
        .lean();
    }
  } else if (mode === "debate") {
    if (message.debateId) {
      doc = await debateModel
        .findById(message.debateId)
        .select(fields)
        .lean();
    } else if (message.topic) {
      doc = await debateModel
        .findOne({ name: message.topic })
        .select(fields)
        .lean();
    }
  } else if (mode === "travel") {
    if (message.travelId) {
      doc = await travelModel
        .findById(message.travelId)
        .select(fields)
        .lean();
    } else if (message.scenario) {
      doc = await travelModel
        .findOne({ name: message.scenario })
        .select(fields)
        .lean();
    }
  }

  const rawVoice = doc?.voiceProfile?.voice || doc?.voice;
  const voice = rawVoice && isVoiceId(rawVoice) ? rawVoice : null;
  const rawSpeed = doc?.voiceProfile?.speed;
  const speed =
    typeof rawSpeed === "number" && Number.isFinite(rawSpeed)
      ? clampPersonaSpeed(rawSpeed)
      : null;
  const gender = doc?.gender ?? null;

  return { voice, speed, gender };
};

const defaultSpeed = (): number => {
  const parsed = Number(process.env.TTS_SPEED ?? "1.0");
  return Number.isFinite(parsed) && parsed > 0
    ? clampPersonaSpeed(parsed)
    : 1.0;
};

/**
 * Resolves the Kokoro voice and speed for a message on the server.
 * Hard rule: when a persona has an explicit gender ("male" | "female"), the returned
 * voice always matches that gender—even if `characterVoices` is off or `doc.voice` is mismatched.
 */
export const resolveVoice = async (
  user: VoiceUser,
  message: VoiceMessage
): Promise<{ voice: VoiceId; speed: number; gender: PersonaGender | null }> => {
  const mode = (message.conversationMode as ConversationMode) || "chat";
  const modeDefault = MODE_DEFAULT_VOICES[mode] ?? DEFAULT_VOICE;
  const persona = await lookupPersona(message);

  const plan = effectivePlan(user);
  const isPaid = plan === "gold" || plan === "platinum";
  const prefs = user?.voicePreferences;

  const customTutorVoice =
    isPaid && isVoiceId(prefs?.tutorVoice) ? prefs.tutorVoice : null;

  let voice: VoiceId;
  if (isPaid) {
    if (PERSONA_MODES.has(mode)) {
      if (prefs?.characterVoices === false) {
        if (
          customTutorVoice &&
          (!persona.gender ||
            persona.gender === "neutral" ||
            getVoiceGender(customTutorVoice) === persona.gender)
        ) {
          voice = customTutorVoice;
        } else {
          voice = persona.voice ?? modeDefault;
        }
      } else {
        voice = persona.voice ?? modeDefault;
      }
    } else {
      voice = customTutorVoice ?? persona.voice ?? modeDefault;
    }
  } else {
    voice = persona.voice ?? modeDefault;
  }

  // Hard gender guard: ensure chosen voice matches persona's explicit gender
  if (persona.gender === "male" || persona.gender === "female") {
    const resolvedGender = getVoiceGender(voice);
    if (resolvedGender !== persona.gender) {
      console.warn(
        `[TTS] Voice "${voice}" (${resolvedGender}) mismatched persona gender "${persona.gender}" in mode "${mode}"; selecting matching voice.`
      );
      if (persona.voice && getVoiceGender(persona.voice) === persona.gender) {
        voice = persona.voice;
      } else {
        const fallback = VOICES.find((v) => v.gender === persona.gender);
        voice = fallback ? fallback.id : voice;
      }
    }
  }

  const speed =
    isPaid && isValidSpeed(prefs?.speed)
      ? clampPersonaSpeed(prefs.speed)
      : persona.speed ?? defaultSpeed();

  return { voice, speed, gender: persona.gender };
};
