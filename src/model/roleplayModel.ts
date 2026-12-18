import mongoose, { Document, model, Schema } from "mongoose";

interface Roleplay {
  name: string;
  description: string;
  imageUrl: string;
  perspective?: string;
  aiName?: string;
  aiRole?: string;
  gender?: "male" | "female" | "neutral";
  voice?: string;
  voiceProfile?: { voice: string; speed: number };
  voiceLocked?: boolean;
  createdAt: Date;
  updatedAt: Date;
}

interface roleplayDocument extends Roleplay, Document {}

const roleplaySchema = new Schema<roleplayDocument>(
  {
    name: { type: String, required: true, trim: true },
    description: { type: String, required: true, trim: true },
    imageUrl: { type: String, required: true, trim: true },
    perspective: { type: String, trim: true },
    aiName: { type: String, trim: true },
    aiRole: { type: String, trim: true },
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

// Index for faster queries
roleplaySchema.index({ name: 1 }, { unique: true });

const roleplayModel = model<roleplayDocument>("roleplay", roleplaySchema);

export { Roleplay, roleplayDocument, roleplayModel };
