import { config } from "dotenv";
config();

import mongoose from "mongoose";
import { characterModel } from "../src/modules/characters/character.model";
import { roleplayModel } from "../src/modules/roleplays/roleplay.model";
import { debateModel } from "../src/modules/debates/debate.model";
import { travelModel } from "../src/modules/travels/travel.model";
import { PersonaGender, pickVoiceForPersona } from "../src/modules/tts/voices";
import { inferPersonaGender } from "./auditVoices";

const isDryRun = process.argv.includes("--dry-run");

const ROLEPLAY_PERSONAS: Record<string, { aiName: string; aiRole: string; gender: PersonaGender }> =
  {
    "Booking a Taxi": { aiName: "Raj", aiRole: "taxi driver", gender: "male" },
    "Booking a Hotel": { aiName: "Emma", aiRole: "hotel receptionist", gender: "female" },
    "Grocery Shopping": { aiName: "Carlos", aiRole: "grocery clerk", gender: "male" },
    "Visiting a Library": { aiName: "Clara", aiRole: "librarian", gender: "female" },
    "Attending a Cooking Class": { aiName: "Marco", aiRole: "chef instructor", gender: "male" },
    "Exploring a Market": { aiName: "Maya", aiRole: "market vendor", gender: "female" },
    "Visiting a Café": { aiName: "Liam", aiRole: "barista", gender: "male" },
    "Going to a Park": { aiName: "Sophie", aiRole: "park regular", gender: "female" },
    "Attending a Festival": { aiName: "Noah", aiRole: "festival organizer", gender: "male" },
    "Visiting a Hair Salon": { aiName: "Chloe", aiRole: "hair stylist", gender: "female" },
    "Ordering Flowers": { aiName: "Oliver", aiRole: "florist", gender: "male" },
    "Ordering a Birthday Cake": { aiName: "Hannah", aiRole: "bakery owner", gender: "female" },
    "Visiting an Art Gallery": { aiName: "Julian", aiRole: "gallery curator", gender: "male" },
    "Going on a Hiking Adventure": { aiName: "Elena", aiRole: "trail guide", gender: "female" },
    "Attending a Concert": { aiName: "Marcus", aiRole: "concert usher", gender: "male" },
    "Starlit Evening Date": { aiName: "Alex", aiRole: "dinner companion", gender: "neutral" },
    "Romantic Café Encounter": { aiName: "Sam", aiRole: "café companion", gender: "neutral" },
    "Sunset Beach Walk": { aiName: "Jordan", aiRole: "walking companion", gender: "neutral" },
    "Doctor's Appointment": { aiName: "Dr. Mehta", aiRole: "general physician", gender: "female" },
    "Opening a Bank Account": { aiName: "Arjun", aiRole: "bank officer", gender: "male" },
    "Returning a Product": { aiName: "Sara", aiRole: "customer-service agent", gender: "female" },
    "Calling Customer Support": { aiName: "Kevin", aiRole: "phone support agent", gender: "male" },
    "Renting an Apartment": { aiName: "Priya", aiRole: "property agent", gender: "female" },
    "Airport Check-in": { aiName: "Daniel", aiRole: "airline check-in agent", gender: "male" },
    "Office Small Talk": { aiName: "Neha", aiRole: "friendly coworker", gender: "female" },
    "Parent–Teacher Meeting": { aiName: "Mr. Thomas", aiRole: "class teacher", gender: "male" },
  };

const DEBATE_OPPONENTS: Array<{ aiName: string; gender: "male" | "female" }> = [
  { aiName: "Michael", gender: "male" },
  { aiName: "Sophia", gender: "female" },
  { aiName: "David", gender: "male" },
  { aiName: "Olivia", gender: "female" },
  { aiName: "Daniel", gender: "male" },
  { aiName: "Claire", gender: "female" },
  { aiName: "Arthur", gender: "male" },
  { aiName: "Rachel", gender: "female" },
  { aiName: "Nathan", gender: "male" },
  { aiName: "Victoria", gender: "female" },
];

const resolvePersonaFields = (
  label: string,
  doc: Record<string, any>,
  index: number
): {
  gender: PersonaGender | null;
  aiName?: string;
  aiRole?: string;
  reason: string;
} => {
  if (label === "Roleplay") {
    const mapped = ROLEPLAY_PERSONAS[doc.name];
    if (mapped) {
      return {
        gender: mapped.gender,
        aiName: mapped.aiName,
        aiRole: mapped.aiRole,
        reason: `roleplay persona (${mapped.aiName}, ${mapped.aiRole})`,
      };
    }
  }

  if (label === "Debate") {
    const opp = DEBATE_OPPONENTS[index % DEBATE_OPPONENTS.length]!;
    return {
      gender: doc.gender === "male" || doc.gender === "female" ? doc.gender : opp.gender,
      aiName: doc.aiName || opp.aiName,
      reason: `debate opponent (${doc.aiName || opp.aiName})`,
    };
  }

  if (label === "Travel") {
    return {
      gender: "female",
      reason: "Travel guide Jennifer",
    };
  }

  if (doc.gender === "male" || doc.gender === "female" || doc.gender === "neutral") {
    return { gender: doc.gender, reason: "existing explicit gender" };
  }

  const inferred = inferPersonaGender(doc);
  if (inferred.gender === "male" || inferred.gender === "female") {
    return { gender: inferred.gender, reason: inferred.reason };
  }

  return { gender: null, reason: "ambiguous (manual review)" };
};

const assignForCollection = async (
  label: string,
  model: mongoose.Model<any>,
  roundRobin: Map<string, number>,
  manualReview: Array<{ collection: string; name: string; reason: string }>,
  maxUsesPerVoice?: number
) => {
  const docs = (await model.find({}).lean()) as Record<string, any>[];
  const usageCounts = new Map<string, number>();
  let updated = 0;

  console.log(`\n=== ${label} (${docs.length})${isDryRun ? " [DRY RUN]" : ""} ===`);
  for (let i = 0; i < docs.length; i++) {
    const doc = docs[i]!;
    if (doc.voiceLocked) {
      if (doc.voice) {
        usageCounts.set(doc.voice, (usageCounts.get(doc.voice) ?? 0) + 1);
      }
      console.log(
        `${doc.name} | locked | voice=${doc.voice || "(none)"} | skipped (voiceLocked=true)`
      );
      continue;
    }

    const { gender, aiName, aiRole, reason: genderReason } = resolvePersonaFields(label, doc, i);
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
        role: aiRole || doc.role,
        speakingStyle: doc.speakingStyle,
        personalityTraits: doc.personalityTraits,
        backstory: doc.backstory,
        description: doc.description,
        perspective: doc.perspective,
        gender: effectiveGender,
      },
      {
        roundRobinCounters: roundRobin,
        usageCounts,
        ...(maxUsesPerVoice !== undefined ? { maxUsesPerVoice } : {}),
      }
    );

    const traitsLabel = Array.isArray(doc.personalityTraits)
      ? doc.personalityTraits.slice(0, 3).join(", ")
      : aiName
        ? `${aiName}${aiRole ? ` (${aiRole})` : ""}`
        : doc.perspective || "-";

    console.log(
      `${doc.name} | ${gender ?? "UNSET"} (${genderReason}) | ${traitsLabel} -> ${voice} | ${speed}x | ${reasons.join("; ")}`
    );

    if (!isDryRun) {
      const updateSet: Record<string, unknown> = {
        voice,
        voiceProfile: { voice, speed },
      };
      if (gender) updateSet.gender = gender;
      if (aiName) updateSet.aiName = aiName;
      if (aiRole) updateSet.aiRole = aiRole;
      await model.updateOne({ _id: doc._id }, { $set: updateSet });
      updated += 1;
    }
  }

  console.log(
    `[${label}] ${isDryRun ? "Would update" : "Updated"} ${isDryRun ? docs.length : updated} of ${docs.length}`
  );
};

const run = async () => {
  const dbUrl = process.env.DATABASE_URL || "mongodb://localhost:27017/englishTutor";
  await mongoose.connect(dbUrl);

  const roundRobin = new Map<string, number>();
  const manualReview: Array<{ collection: string; name: string; reason: string }> = [];

  await assignForCollection("Character", characterModel, roundRobin, manualReview, 3);
  await assignForCollection("Roleplay", roleplayModel, roundRobin, manualReview, 3);
  await assignForCollection("Debate", debateModel, roundRobin, manualReview, 3);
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
