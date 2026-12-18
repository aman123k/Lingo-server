import { config } from "dotenv";
config();

import mongoose from "mongoose";
import { characterModel } from "../src/modules/characters/character.model";
import { roleplayModel } from "../src/modules/roleplays/roleplay.model";
import { debateModel } from "../src/modules/debates/debate.model";
import { travelModel } from "../src/modules/travels/travel.model";
import { isVoiceId } from "../src/modules/tts/voices";

type InferredGender = "male" | "female" | "neutral" | "unknown";

const prefixGender = (voice?: string): "male" | "female" | "unknown" => {
  if (!voice) return "unknown";
  if (voice.startsWith("am_") || voice.startsWith("bm_")) return "male";
  if (voice.startsWith("af_") || voice.startsWith("bf_")) return "female";
  return "unknown";
};

export const inferPersonaGender = (doc: {
  name?: string;
  role?: string;
  backstory?: string;
  description?: string;
  perspective?: string;
  speakingStyle?: string;
}): { gender: InferredGender; reason: string } => {
  const narrative = `${doc.backstory || ""} ${doc.description || ""} ${doc.perspective || ""}`;
  const titleText = `${doc.role || ""} ${doc.name || ""}`;

  // 1. Pronouns in backstory / narrative
  const malePronouns = (narrative.match(/\b(he|him|his|himself)\b/gi) || []).length;
  const femalePronouns = (narrative.match(/\b(she|her|hers|herself)\b/gi) || []).length;
  if (malePronouns > femalePronouns && malePronouns > 0) {
    return {
      gender: "male",
      reason: `pronouns (${malePronouns} male vs ${femalePronouns} female)`,
    };
  }
  if (femalePronouns > malePronouns && femalePronouns > 0) {
    return {
      gender: "female",
      reason: `pronouns (${femalePronouns} female vs ${malePronouns} male)`,
    };
  }

  // 2. Titles / gendered role words
  const maleWords =
    /\b(mr|sir|gentleman|king|prince|father|dad|uncle|brother|boy|man|lord|duke|wizard|grandfather|grandpa|sherlock|holmes|butler|husband|son|guy)\b/i;
  const femaleWords =
    /\b(ms|mrs|miss|lady|queen|princess|mother|mom|aunt|sister|girl|woman|duchess|witch|grandmother|grandma|wife|daughter|actress|waitress)\b/i;

  const hasMaleWord = maleWords.test(`${titleText} ${narrative}`);
  const hasFemaleWord = femaleWords.test(`${titleText} ${narrative}`);
  if (hasMaleWord && !hasFemaleWord) {
    return { gender: "male", reason: "gendered title/role keyword" };
  }
  if (hasFemaleWord && !hasMaleWord) {
    return { gender: "female", reason: "gendered title/role keyword" };
  }

  // 3. Common first names
  const maleNames =
    /\b(adam|alex|arthur|ben|charlie|daniel|david|drake|edward|ethan|frank|george|harry|henry|jack|james|john|leo|liam|lucas|mark|max|michael|nathan|noah|oliver|oscar|paul|peter|richard|robert|ryan|sam|thomas|tony|victor|william|albert|einstein|elon|musk|steve|jobs|tony|stark|shakespeare)\b/i;
  const femaleNames =
    /\b(alice|bella|claire|emma|emily|eva|grace|hannah|isabella|jennifer|jessica|julia|kate|lily|lisa|lucy|maria|mary|maya|mia|nicole|olivia|rachel|sarah|sophia|taylor|victoria|cleo|cleopatra|marie|curie|hermione|oprah)\b/i;

  const hasMaleName = maleNames.test(doc.name || "");
  const hasFemaleName = femaleNames.test(doc.name || "");
  if (hasMaleName && !hasFemaleName) {
    return { gender: "male", reason: "name" };
  }
  if (hasFemaleName && !hasMaleName) {
    return { gender: "female", reason: "name" };
  }

  return { gender: "unknown", reason: "ambiguous" };
};

const auditCollection = async (
  label: string,
  model: mongoose.Model<any>
): Promise<{ total: number; mismatches: number; noVoice: number; unknownId: number }> => {
  const docs = (await model.find({}).lean()) as Record<string, any>[];
  let mismatches = 0;
  let noVoice = 0;
  let unknownId = 0;

  console.log(`\n=== ${label} (${docs.length}) ===`);
  for (const doc of docs) {
    const storedVoice = doc.voice || "";
    const voiceGender = prefixGender(storedVoice);
    const explicitGender =
      doc.gender === "male" || doc.gender === "female" || doc.gender === "neutral"
        ? doc.gender
        : null;
    const { gender: inferredRaw, reason: inferredReason } = inferPersonaGender(doc);
    const expectedGender = explicitGender ?? inferredRaw;
    const reason = explicitGender ? `explicit (${doc.aiName || explicitGender})` : inferredReason;

    const flags: string[] = [];
    if (!storedVoice) {
      flags.push("NO_VOICE");
      noVoice += 1;
    } else if (!isVoiceId(storedVoice)) {
      flags.push("UNKNOWN_VOICE_ID");
      unknownId += 1;
    }

    if (
      storedVoice &&
      voiceGender !== "unknown" &&
      (expectedGender === "male" || expectedGender === "female") &&
      voiceGender !== expectedGender
    ) {
      flags.push("MISMATCH");
      mismatches += 1;
    }

    const backstorySnippet = String(doc.backstory || doc.description || "")
      .replace(/\s+/g, " ")
      .slice(0, 80);
    const traits = Array.isArray(doc.personalityTraits)
      ? doc.personalityTraits.join(", ")
      : doc.perspective || "";

    console.log(
      [
        `name=${JSON.stringify(doc.name || "")}`,
        `role=${JSON.stringify(doc.role || "-")}`,
        `backstory=${JSON.stringify(backstorySnippet)}`,
        `style=${JSON.stringify(doc.speakingStyle || "-")}`,
        `traits=${JSON.stringify(traits || "-")}`,
        `voice=${storedVoice || "(none)"}`,
        `voiceGender=${voiceGender}`,
        `expected=${expectedGender} (${reason})`,
        `flags=${flags.length ? flags.join(",") : "OK"}`,
      ].join(" | ")
    );
  }

  return { total: docs.length, mismatches, noVoice, unknownId };
};

const run = async () => {
  const dbUrl = process.env.DATABASE_URL || "mongodb://localhost:27017/englishTutor";
  await mongoose.connect(dbUrl);

  const results = [
    await auditCollection("Character", characterModel),
    await auditCollection("Roleplay", roleplayModel),
    await auditCollection("Debate", debateModel),
    await auditCollection("Travel", travelModel),
  ];

  const totals = results.reduce(
    (acc, r) => ({
      total: acc.total + r.total,
      mismatches: acc.mismatches + r.mismatches,
      noVoice: acc.noVoice + r.noVoice,
      unknownId: acc.unknownId + r.unknownId,
    }),
    { total: 0, mismatches: 0, noVoice: 0, unknownId: 0 }
  );

  console.log(
    `\nSUMMARY: total=${totals.total}, MISMATCH=${totals.mismatches}, NO_VOICE=${totals.noVoice}, UNKNOWN_VOICE_ID=${totals.unknownId}`
  );
  await mongoose.disconnect();
};

if (require.main === module) {
  run().catch((err) => {
    console.error("auditVoices failed:", err);
    process.exit(1);
  });
}
