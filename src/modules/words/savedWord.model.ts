import mongoose, { Document, model, Schema } from "mongoose";

export type SavedWordSource = "lookup" | "wod" | "summary";

export interface SavedWord {
  userId: mongoose.Types.ObjectId;
  word: string;
  meaning: string;
  example: string;
  translation?: string;
  source: SavedWordSource;
  nextReviewAt: Date;
  intervalDays: number;
  createdAt: Date;
}

export interface SavedWordDocument extends SavedWord, Document {}

const savedWordSchema = new Schema<SavedWordDocument>({
  userId: { type: Schema.Types.ObjectId, required: true, ref: "user" },
  word: { type: String, required: true, trim: true, lowercase: true },
  meaning: { type: String, required: true, trim: true },
  example: { type: String, default: "", trim: true },
  translation: { type: String, trim: true },
  source: {
    type: String,
    required: true,
    enum: ["lookup", "wod", "summary"],
    default: "lookup",
  },
  nextReviewAt: { type: Date, default: Date.now },
  intervalDays: { type: Number, default: 1 },
  createdAt: { type: Date, default: Date.now },
});

savedWordSchema.index({ userId: 1, word: 1 }, { unique: true });
savedWordSchema.index({ userId: 1, nextReviewAt: 1 });

export const savedWordModel = model<SavedWordDocument>("savedWord", savedWordSchema);
