import mongoose, { Document, model, Schema } from "mongoose";

interface Debate {
  name: string;
  perspective: string;
  description: string;
  imageUrl: string;
  aiName?: string;
  gender?: "male" | "female" | "neutral";
  voice?: string;
  voiceProfile?: { voice: string; speed: number };
  voiceLocked?: boolean;
  createdAt: Date;
  updatedAt: Date;
}

interface debateDocument extends Debate, Document {}

const debateSchema = new Schema<debateDocument>(
  {
    name: { type: String, required: true, trim: true },
    perspective: { type: String, required: true, trim: true },
    description: { type: String, required: true, trim: true },
    imageUrl: { type: String, required: true, trim: true },
    aiName: { type: String, trim: true },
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
debateSchema.index({ name: 1 }, { unique: true });

const debateModel = model<debateDocument>("debate", debateSchema);

export { Debate, debateDocument, debateModel };
