import fs from "fs";
import path from "path";
import mongoose from "mongoose";
import { config } from "dotenv";
import { characterModel } from "../src/modules/characters/character.model";
import { roleplayModel } from "../src/modules/roleplays/roleplay.model";
import { debateModel } from "../src/modules/debates/debate.model";
import { travelModel } from "../src/modules/travels/travel.model";
import { userModel } from "../src/modules/users/user.model";
import charactersData from "../src/data/seed/characters.json";
import roleplaysData from "../src/data/seed/roleplays.json";
import debatesData from "../src/data/seed/debates.json";
import travelsData from "../src/data/seed/travels.json";

config();

const dbUrl = process.env.DATABASE_URL || "mongodb://localhost:27017/englishTutor";
const clientPublicDir = path.resolve(__dirname, "../../Lingo/public");

const missingImages: string[] = [];

const warnIfLocalImageMissing = (label: string, name: string, imageUrl: string) => {
  if (!imageUrl.startsWith("/Images/")) return;
  const diskPath = path.join(clientPublicDir, imageUrl.replace(/^\/+/, ""));
  if (!fs.existsSync(diskPath)) {
    const entry = `${label} "${name}" -> ${imageUrl}`;
    missingImages.push(entry);
    console.warn(`[WARN] Missing image: ${entry}`);
  }
};

const syncDatabase = async () => {
  try {
    await mongoose.connect(dbUrl);
    console.log("Connected to database successfully");

    // Migrate existing users to have "free" plan if not set
    const userMigration = await userModel.updateMany(
      { subscriptionPlan: { $exists: false } },
      { $set: { subscriptionPlan: "free" } }
    );
    console.log(`Migrated ${userMigration.modifiedCount} users to "free" plan.`);

    // Drop legacy unique index `name_1` on characters if present, then sync schema indexes
    const existingIndexes = await characterModel.collection.indexes();
    if (existingIndexes.some((idx) => idx.name === "name_1")) {
      await characterModel.collection.dropIndex("name_1");
      console.log("Dropped legacy unique index name_1 on characters collection.");
    }
    await characterModel.syncIndexes();

    // Sync default character documents (never touch user-owned custom characters)
    for (const item of charactersData) {
      warnIfLocalImageMissing("character", item.name, item.imageUrl);
      const updateFields: Record<string, unknown> = {
        role: item.role,
        personalityTraits: item.personalityTraits,
        backstory: item.backstory,
        interests: item.interests,
        imageUrl: item.imageUrl,
      };
      if ("gender" in item && item.gender) {
        updateFields.gender = item.gender;
      }
      if ("voice" in item && item.voice) {
        updateFields.voice = item.voice;
        updateFields.voiceProfile = { voice: item.voice, speed: 1.0 };
        updateFields.voiceLocked = true;
      }

      const updated = await characterModel.findOneAndUpdate(
        { name: item.name, $or: [{ ownerId: { $exists: false } }, { ownerId: null }] },
        { $set: updateFields },
        { upsert: true, new: true }
      );
      console.log(`Synced character: ${updated.name} -> ${updated.imageUrl}`);
    }

    // Sync roleplay documents
    for (const item of roleplaysData) {
      warnIfLocalImageMissing("roleplay", item.name, item.imageUrl);
      const updateFields: Record<string, unknown> = {
        description: item.description,
        imageUrl: item.imageUrl,
      };
      if ("perspective" in item && item.perspective) {
        updateFields.perspective = item.perspective;
      }

      const updated = await roleplayModel.findOneAndUpdate(
        { name: item.name },
        { $set: updateFields },
        { upsert: true, new: true }
      );
      console.log(`Synced roleplay: ${updated.name} -> ${updated.imageUrl}`);
    }

    // Sync debate documents
    for (const item of debatesData) {
      warnIfLocalImageMissing("debate", item.name, item.imageUrl);
      const updated = await debateModel.findOneAndUpdate(
        { name: item.name },
        {
          $set: {
            perspective: item.perspective,
            description: item.description,
            imageUrl: item.imageUrl,
          },
        },
        { upsert: true, new: true }
      );
      console.log(`Synced debate: ${updated.name} -> ${updated.imageUrl}`);
    }

    // Sync travel documents
    for (const item of travelsData) {
      warnIfLocalImageMissing("travel", item.name, item.imageUrl);
      const updated = await travelModel.findOneAndUpdate(
        { name: item.name },
        {
          $set: {
            description: item.description,
            imageUrl: item.imageUrl,
            perspective: item.perspective,
          },
        },
        { upsert: true, new: true }
      );
      console.log(`Synced travel: ${updated.name} -> ${updated.imageUrl}`);
    }

    if (missingImages.length > 0) {
      console.warn(`\n=== Missing seed images (${missingImages.length}) ===`);
      for (const line of missingImages) {
        console.warn(`- ${line}`);
      }
    }

    console.log(
      "\nDatabase synchronization completed! Remember to run `npm run assign-voices` to assign personas and voices to any new roleplays/debates."
    );
  } catch (error) {
    console.error("Error syncing database:", error);
  } finally {
    await mongoose.disconnect();
    console.log("Disconnected from database");
  }
};

syncDatabase();
