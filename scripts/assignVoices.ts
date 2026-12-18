import { config } from "dotenv";
config();

import mongoose from "mongoose";
import { characterModel } from "../src/model/characterModel";
import { roleplayModel } from "../src/model/roleplayModel";
import { debateModel } from "../src/model/debateModel";
import { travelModel } from "../src/model/travelModel";
import {
  PersonaGender,
  pickVoiceForPersona,
} from "../src/lib/tts/voices";
import { inferPersonaGender } from "./auditVoices";

const isDryRun = process.argv.includes("--dry-run");

const resolvePersonaGender = (
  label: string,
  doc: Record<string, any>
): { gender: PersonaGender | null; reason: string } => {
  if (doc.gender === "male" || doc.gender === "female" || doc.gender === "neutral") {
    return { gender: doc.gender, reason: "existing explicit gender" };
  }

  if (label === "Debate") {
    return { gender: "neutral", reason: "debate topic (neutral AI moderator)" };
  }

  const inferred = inferPersonaGender(doc);
  if (inferred.gender === "male" || inferred.gender === "female") {
    return { gender: inferred.gender, reason: inferred.reason };
  }

  if (label === "Travel" && /\bjennifer\b/i.test(doc.description || "")) {
    return { gender: "female", reason: "Travel guide Jennifer" };
  }

  return { gender: null, reason: "ambiguous (manual review)" };
};

const assignForCollection = async (
  label: string,
  model: mongoose.Model<any>,
  roundRobin: Map<string, number>,
  manualReview: Array<{ collection: string; name: string; reason: string }>
) => {
  const docs = (await model.find({}).lean()) as Record<string, any>[];
  let updated = 0;

  console.log(`\n=== ${label} (${docs.length})${isDryRun ? " [DRY RUN]" : ""} ===`);
  for (const doc of docs) {
    if (doc.voiceLocked) {
      console.log(
        `${doc.name} | locked | voice=${doc.voice || "(none)"} | skipped (voiceLocked=true)`
      );
      continue;
    }

    const { gender, reason: genderReason } = resolvePersonaGender(label, doc);
    if (!gender) {
      manualReview.push({
        collection: label,
        name: String(doc.name || doc._id),
        reason: genderReason,
      });
    }

    const effectiveGender: PersonaGender = gender ?? "neutral";
    const { voice, speed, reasons } = pickVoiceForPersona(
      {
        name: doc.name,
        role: doc.role,
        speakingStyle: doc.speakingStyle,
        personalityTraits: doc.personalityTraits,
        backstory: doc.backstory,
        description: doc.description,
        perspective: doc.perspective,
        gender: effectiveGender,
      },
      roundRobin
    );

    const traitsLabel = Array.isArray(doc.personalityTraits)
      ? doc.personalityTraits.slice(0, 3).join(", ")
      : doc.perspective || "-";

    console.log(
      `${doc.name} | ${gender ?? "UNSET"} (${genderReason}) | ${traitsLabel} -> ${voice} | ${speed}x | ${reasons.join("; ")}`
    );

    if (!isDryRun) {
      const updateSet: Record<string, unknown> = {
        voice,
        voiceProfile: { voice, speed },
      };
      if (gender) {
        updateSet.gender = gender;
      }
      await model.updateOne({ _id: doc._id }, { $set: updateSet });
      updated += 1;
    }
  }

  console.log(
    `[${label}] ${isDryRun ? "Would update" : "Updated"} ${isDryRun ? docs.length : updated} of ${docs.length}`
  );
};

const run = async () => {
  const dbUrl =
    process.env.DATABASE_URL || "mongodb://localhost:27017/englishTutor";
  await mongoose.connect(dbUrl);

  const roundRobin = new Map<string, number>();
  const manualReview: Array<{ collection: string; name: string; reason: string }> = [];

  await assignForCollection("Character", characterModel, roundRobin, manualReview);
  await assignForCollection("Roleplay", roleplayModel, roundRobin, manualReview);
  await assignForCollection("Debate", debateModel, roundRobin, manualReview);
  await assignForCollection("Travel", travelModel, roundRobin, manualReview);

  if (manualReview.length > 0) {
    console.log("\n=== FLAGGED FOR MANUAL REVIEW ===");
    for (const item of manualReview) {
      console.log(`- [${item.collection}] ${item.name}: ${item.reason}`);
    }
  } else {
    console.log("\nNo personas flagged for manual review.");
  }

  await mongoose.disconnect();
};

run().catch((err) => {
  console.error("assignVoices failed:", err);
  process.exit(1);
});
