import mongoose, { Document, model, Schema } from "mongoose";

interface Character {
  ownerId?: mongoose.Types.ObjectId;
  name: string;
  role: string;
  personalityTraits: string[];
  backstory: string;
  interests: string[];
  imageUrl: string;
  speakingStyle?: string;
  gender?: "male" | "female" | "neutral";
  voice?: string;
  voiceProfile?: { voice: string; speed: number };
  voiceLocked?: boolean;
  createdAt: Date;
  updatedAt: Date;
}

interface characterDocument extends Character, Document {}

const characterSchema = new Schema<characterDocument>(
  {
    ownerId: { type: Schema.Types.ObjectId, ref: "user", index: true },
    name: { type: String, required: true, trim: true },
    role: { type: String, required: true, trim: true },
    personalityTraits: { type: [String], required: true, default: [] },
    backstory: { type: String, required: true, trim: true },
    interests: { type: [String], required: true, default: [] },
    imageUrl: { type: String, default: "", trim: true },
    speakingStyle: { type: String, trim: true },
    gender: { type: String, enum: ["male", "female", "neutral"] },
    voice: { type: String, trim: true },
    voiceProfile: {
      voice: { type: String, trim: true },
      speed: { type: Number },
    },
    voiceLocked: { type: Boolean, default: false },
    createdAt: { type: Date, default: Date.now },
    updatedAt: { type: Date, default: Date.now },
  },
  {
    timestamps: true,
  }
);

// Index for faster queries (unique per owner; default characters have no ownerId)
characterSchema.index({ ownerId: 1, name: 1 }, { unique: true });

const characterModel = model<characterDocument>("character", characterSchema);

export { Character, characterDocument, characterModel };
