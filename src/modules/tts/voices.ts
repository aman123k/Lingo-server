import mongoose from "mongoose";
import { characterModel } from "../characters/character.model";
import { debateModel } from "../debates/debate.model";
import { roleplayModel } from "../roleplays/roleplay.model";
import { travelModel } from "../travels/travel.model";
import { effectivePlan } from "../../shared/plans";
import { ConversationMode } from "../conversations/conversation.model";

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
  /** Kokoro's official overallGrade from its VOICES.md */
  grade: string;
}

/**
 * Full Kokoro v1.0 28-voice catalog.
 * The app maps each id to the closest voice built into the learner's device.
 */
export const VOICES: VoiceOption[] = [
  // ── US Female (af_) ──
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
    id: "af_aoede",
    label: "Aoede",
    gender: "female",
    accent: "US",
    description: "Poised, melodic American female voice",
    age: "adult",
    energy: "calm",
    warmth: "warm",
    grade: "C+",
  },
  {
    id: "af_kore",
    label: "Kore",
    gender: "female",
    accent: "US",
    description: "Clear, poised American female voice",
    age: "young",
    energy: "neutral",
    warmth: "crisp",
    grade: "C+",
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
    id: "af_alloy",
    label: "Alloy",
    gender: "female",
    accent: "US",
    description: "Balanced, neutral American female voice",
    age: "adult",
    energy: "neutral",
    warmth: "neutral",
    grade: "C",
  },
  {
    id: "af_nova",
    label: "Nova",
    gender: "female",
    accent: "US",
    description: "Bright, modern American female voice",
    age: "young",
    energy: "energetic",
    warmth: "crisp",
    grade: "C",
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
    id: "af_jessica",
    label: "Jessica",
    gender: "female",
    accent: "US",
    description: "Casual, direct American female voice",
    age: "young",
    energy: "neutral",
    warmth: "neutral",
    grade: "D",
  },
  {
    id: "af_river",
    label: "River",
    gender: "female",
    accent: "US",
    description: "Soft, relaxed American female voice",
    age: "adult",
    energy: "calm",
    warmth: "warm",
    grade: "D",
  },

  // ── US Male (am_) ──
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
    id: "am_echo",
    label: "Echo",
    gender: "male",
    accent: "US",
    description: "Steady, resonant American male voice",
    age: "adult",
    energy: "neutral",
    warmth: "neutral",
    grade: "D",
  },
  {
    id: "am_eric",
    label: "Eric",
    gender: "male",
    accent: "US",
    description: "Clear, everyday American male voice",
    age: "adult",
    energy: "neutral",
    warmth: "warm",
    grade: "D",
  },
  {
    id: "am_liam",
    label: "Liam",
    gender: "male",
    accent: "US",
    description: "Youthful, approachable American male voice",
    age: "young",
    energy: "energetic",
    warmth: "warm",
    grade: "D",
  },
  {
    id: "am_onyx",
    label: "Onyx",
    gender: "male",
    accent: "US",
    description: "Deep, commanding American male voice",
    age: "mature",
    energy: "calm",
    warmth: "crisp",
    grade: "D",
  },
  {
    id: "am_santa",
    label: "Santa",
    gender: "male",
    accent: "US",
    description: "Jolly, warm, mature Santa voice",
    age: "mature",
    energy: "calm",
    warmth: "warm",
    grade: "D-",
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

  // ── UK Female (bf_) ──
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
    id: "bf_alice",
    label: "Alice",
    gender: "female",
    accent: "UK",
    description: "Bright, articulate British female voice",
    age: "young",
    energy: "neutral",
    warmth: "crisp",
    grade: "D",
  },
  {
    id: "bf_lily",
    label: "Lily",
    gender: "female",
    accent: "UK",
    description: "Soft, friendly British female voice",
    age: "young",
    energy: "calm",
    warmth: "warm",
    grade: "D",
  },

  // ── UK Male (bm_) ──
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
    id: "bm_fable",
    label: "Fable",
    gender: "male",
    accent: "UK",
    description: "Dramatic, resonant British male voice",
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
  {
    id: "bm_daniel",
    label: "Daniel",
    gender: "male",
    accent: "UK",
    description: "Crisp, formal British male voice",
    age: "adult",
    energy: "neutral",
    warmth: "crisp",
    grade: "D",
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
  interview: "bm_george",
  negotiation: "am_michael",
  presentation: "bf_emma",
};

export const SPEEDS = [0.8, 0.9, 1.0, 1.1, 1.2] as const;

const VOICE_MAP = new Map<string, VoiceOption>(VOICES.map((v) => [v.id, v]));

export const isVoiceId = (x: unknown): x is VoiceId => typeof x === "string" && VOICE_MAP.has(x);

export const isValidSpeed = (x: unknown): x is (typeof SPEEDS)[number] =>
  typeof x === "number" && (SPEEDS as readonly number[]).includes(x);

export const clampPersonaSpeed = (speed: number): number =>
  Math.round(Math.max(0.85, Math.min(1.15, speed)) * 100) / 100;

export const getVoiceGender = (voiceId: string): "male" | "female" | null => {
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
  "D+": 1.2,
  D: 1,
  "D-": 0.5,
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

export interface PickVoiceOptions {
  roundRobinCounters?: Map<string, number>;
  usageCounts?: Map<string, number>;
  maxUsesPerVoice?: number;
}

/**
 * Scores every voice matching `persona.gender` against the persona's origin, traits,
 * role, speakingStyle, and backstory. Supports special-case matching and max-use caps.
 */
export const pickVoiceForPersona = (
  persona: PersonaInput,
  options: PickVoiceOptions = {}
): { voice: VoiceId; speed: number; reasons: string[] } => {
  const { roundRobinCounters, usageCounts, maxUsesPerVoice } = options;
  const name = (persona.name || "").trim();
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

  const allowedGenders =
    persona.gender === "male" || persona.gender === "female"
      ? [persona.gender]
      : ["female", "male"];

  const allCandidates = VOICES.filter((v) => allowedGenders.includes(v.gender));
  const underCap =
    maxUsesPerVoice && usageCounts
      ? allCandidates.filter((v) => (usageCounts.get(v.id) ?? 0) < maxUsesPerVoice)
      : allCandidates;
  const pool = underCap.length > 0 ? underCap : allCandidates;

  const pickFromPreferred = (
    preferredIds: string[],
    speed: number,
    reason: string
  ): { voice: VoiceId; speed: number; reasons: string[] } => {
    const valid = preferredIds
      .map((id) => pool.find((v) => v.id === id))
      .filter((v): v is VoiceOption => Boolean(v));
    if (valid.length > 0) {
      const key = `special:${reason}`;
      const count = roundRobinCounters?.get(key) ?? 0;
      roundRobinCounters?.set(key, count + 1);
      const chosen = valid[count % valid.length]!;
      usageCounts?.set(chosen.id, (usageCounts.get(chosen.id) ?? 0) + 1);
      return { voice: chosen.id, speed: clampPersonaSpeed(speed), reasons: [reason] };
    }
    // Fall through to general scoring if all preferred are at cap
    return scoreAndPick();
  };

  // Special cases
  if (/\bsanta\b/i.test(name)) {
    return pickFromPreferred(["am_santa"], 0.95, "special: Santa Claus -> am_santa @0.95");
  }
  if (/\b(spider-?man|peter parker)\b/i.test(name)) {
    return pickFromPreferred(
      ["am_puck", "am_liam"],
      1.05,
      "special: young US hero -> am_puck/am_liam @1.05"
    );
  }
  if (/\b(thor|odin|ra|shiva|maharana pratap|shivaji)\b/i.test(name)) {
    return pickFromPreferred(
      ["am_onyx", "bm_fable", "am_michael"],
      0.92,
      "special: mighty god/warrior -> am_onyx/bm_fable/am_michael @0.92"
    );
  }
  if (/\b(socrates|jesus|ashoka)\b/i.test(name)) {
    return pickFromPreferred(
      ["am_michael", "bm_george", "am_echo"],
      0.92,
      "special: wise teacher -> calm mature @0.92"
    );
  }

  function scoreAndPick(): { voice: VoiceId; speed: number; reasons: string[] } {
    const desiredAges = new Set<VoiceAge>();
    const desiredEnergies = new Set<VoiceEnergy>();
    const desiredWarmths = new Set<VoiceWarmth>();
    let desiredAccent: "US" | "UK" | null = null;
    const reasons: string[] = [];
    const speedAdjustments: number[] = [];

    // Origin-based accent (only British/English -> UK, American -> US, others -> any accent)
    if (
      /\b(british|english|london|oxford|england|heathrow|sherlock|holmes|shakespeare|butler)\b/i.test(
        text
      )
    ) {
      desiredAccent = "UK";
      desiredWarmths.add("crisp");
      speedAdjustments.push(0.95);
      reasons.push("origin: British -> UK+crisp @0.95");
    } else if (
      /\b(american|usa|united states|new york|homelander|spider-?man|elon musk|starlight|billy butcher|butcher|death valley)\b/i.test(
        text
      )
    ) {
      desiredAccent = "US";
      reasons.push("origin: American -> US");
    }

    if (
      /\b(wise|elderly|professor|grandfather|grandmother|sage|philosophical|ancient|saint|monk|mystical|meditative|polymath)\b/i.test(
        text
      )
    ) {
      desiredAges.add("mature");
      desiredEnergies.add("calm");
      speedAdjustments.push(0.92);
      reasons.push("wise/mature -> mature+calm @0.92");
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
      /\b(friendly|coach|teacher|kind|caring|generous|compassionate|helpful|guide|warm|devout|hopeful|gentle|polite)\b/i.test(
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
      speedAdjustments.push(0.92);
      reasons.push("stern/powerful -> crisp+calm @0.92");
    }

    const speed = clampPersonaSpeed(
      speedAdjustments.length > 0
        ? speedAdjustments.reduce((a, b) => a + b, 0) / speedAdjustments.length
        : 1.0
    );

    const scored = pool.map((v) => {
      let score = GRADE_BONUS[v.grade] ?? 1;
      if (desiredAges.has(v.age)) score += 3;
      if (desiredEnergies.has(v.energy)) score += 3;
      if (desiredWarmths.has(v.warmth)) score += 3;
      if (desiredAccent && v.accent === desiredAccent) score += 5;
      // Slight penalty for already-used voices so voices spread naturally
      if (usageCounts) {
        score -= (usageCounts.get(v.id) ?? 0) * 0.75;
      }
      return { voice: v, score };
    });

    scored.sort((a, b) => b.score - a.score);
    const topScore = scored[0]?.score ?? 0;
    const tied = scored.filter((s) => topScore - s.score <= 0.5);
    const bucketKey = `${persona.gender || "neutral"}:${reasons.join("|")}`;
    const count = roundRobinCounters?.get(bucketKey) ?? 0;
    roundRobinCounters?.set(bucketKey, count + 1);
    const chosen = tied[count % tied.length]!.voice;

    usageCounts?.set(chosen.id, (usageCounts.get(chosen.id) ?? 0) + 1);

    if (reasons.length === 0) {
      reasons.push(`tone/grade match (${chosen.grade})`);
    }

    return { voice: chosen.id, speed, reasons };
  }

  return scoreAndPick();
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

export interface VoiceMessage {
  conversationMode?: ConversationMode | string;
  characterId?: mongoose.Types.ObjectId | string | null;
  roleplayId?: mongoose.Types.ObjectId | string | null;
  debateId?: mongoose.Types.ObjectId | string | null;
  travelId?: mongoose.Types.ObjectId | string | null;
  topic?: string | null;
  scenario?: string | null;
}

const PERSONA_MODES = new Set<string>([
  "character",
  "roleplay",
  "debate",
  "interview",
  "negotiation",
  "presentation",
]);

export interface PersonaLookupResult {
  voice: VoiceId | null;
  speed: number | null;
  gender: PersonaGender | null;
  personaData: PersonaInput | null;
}

const fetchPersona = async (message: VoiceMessage): Promise<PersonaLookupResult> => {
  const mode = message.conversationMode;
  let doc: Record<string, any> | null = null;
  const fields =
    "name role speakingStyle personalityTraits backstory description perspective voice voiceProfile gender";

  if (mode === "character" && message.characterId) {
    doc = await characterModel.findById(message.characterId).select(fields).lean();
  } else if (mode === "roleplay") {
    if (message.roleplayId) {
      doc = await roleplayModel.findById(message.roleplayId).select(fields).lean();
    } else if (message.scenario) {
      doc = await roleplayModel.findOne({ name: message.scenario }).select(fields).lean();
    }
  } else if (mode === "debate") {
    if (message.debateId) {
      doc = await debateModel.findById(message.debateId).select(fields).lean();
    } else if (message.topic) {
      doc = await debateModel.findOne({ name: message.topic }).select(fields).lean();
    }
  } else if (mode === "travel") {
    if (message.travelId) {
      doc = await travelModel.findById(message.travelId).select(fields).lean();
    } else if (message.scenario) {
      doc = await travelModel.findOne({ name: message.scenario }).select(fields).lean();
    }
  }

  const rawVoice = doc?.voiceProfile?.voice || doc?.voice;
  const voice = rawVoice && isVoiceId(rawVoice) ? rawVoice : null;
  const rawSpeed = doc?.voiceProfile?.speed;
  const speed =
    typeof rawSpeed === "number" && Number.isFinite(rawSpeed) ? clampPersonaSpeed(rawSpeed) : null;
  const gender = (doc?.gender as PersonaGender | undefined) ?? null;

  return {
    voice,
    speed,
    gender,
    personaData: doc
      ? {
          name: doc.name,
          role: doc.role,
          speakingStyle: doc.speakingStyle,
          personalityTraits: doc.personalityTraits,
          backstory: doc.backstory,
          description: doc.description,
          perspective: doc.perspective,
          ...(gender ? { gender } : {}),
        }
      : null,
  };
};

const lookupPersona = (
  message: VoiceMessage,
  personaCache?: Map<string, Promise<PersonaLookupResult>>
): Promise<PersonaLookupResult> => {
  if (!personaCache) return fetchPersona(message);
  const key = `${message.conversationMode || ""}:${message.characterId || ""}:${message.roleplayId || ""}:${message.debateId || ""}:${message.travelId || ""}:${message.scenario || ""}:${message.topic || ""}`;
  let promise = personaCache.get(key);
  if (!promise) {
    promise = fetchPersona(message);
    personaCache.set(key, promise);
  }
  return promise;
};

const defaultSpeed = (): number => {
  const parsed = Number(process.env.TTS_SPEED ?? "1.0");
  return Number.isFinite(parsed) && parsed > 0 ? clampPersonaSpeed(parsed) : 1.0;
};

/**
 * Resolves the voice id and speed the app should use to speak a message.
 * Accepts an optional per-request `personaCache` so history endpoints don't repeat DB lookups.
 */
export const resolveVoice = async (
  user: VoiceUser,
  message: VoiceMessage,
  personaCache?: Map<string, Promise<PersonaLookupResult>>
): Promise<{ voice: VoiceId; speed: number; gender: PersonaGender | null }> => {
  const mode = (message.conversationMode as ConversationMode) || "chat";
  const modeDefault = MODE_DEFAULT_VOICES[mode] ?? DEFAULT_VOICE;
  const persona = await lookupPersona(message, personaCache);

  const plan = effectivePlan(user);
  const isPaid = plan === "gold" || plan === "platinum";
  const prefs = user?.voicePreferences;

  const customTutorVoice = isPaid && isVoiceId(prefs?.tutorVoice) ? prefs.tutorVoice : null;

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

  // Hard gender guard: if voice mismatches persona's explicit gender, pick best matching voice via pickVoiceForPersona
  if (persona.gender === "male" || persona.gender === "female") {
    const resolvedGender = getVoiceGender(voice);
    if (resolvedGender !== persona.gender) {
      console.warn(
        `[TTS] Voice "${voice}" (${resolvedGender}) mismatched persona gender "${persona.gender}" in mode "${mode}"; picking matching voice.`
      );
      if (persona.voice && getVoiceGender(persona.voice) === persona.gender) {
        voice = persona.voice;
      } else {
        voice = pickVoiceForPersona({
          ...(persona.personaData || {}),
          gender: persona.gender,
        }).voice;
      }
    }
  }

  const speed =
    isPaid && isValidSpeed(prefs?.speed)
      ? clampPersonaSpeed(prefs.speed)
      : (persona.speed ?? defaultSpeed());

  return { voice, speed, gender: persona.gender };
};
