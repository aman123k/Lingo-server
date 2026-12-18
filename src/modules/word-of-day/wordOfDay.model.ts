import { Document, model, Schema } from "mongoose";

export interface WordOfDay {
  date: string;
  word: string;
  partOfSpeech: string;
  meaning: string;
  example: string;
  level: string;
  synonyms: string[];
  createdAt: Date;
}

export interface WordOfDayDocument extends WordOfDay, Document {}

const wordOfDaySchema = new Schema<WordOfDayDocument>({
  date: { type: String, required: true, unique: true, trim: true },
  word: { type: String, required: true, trim: true },
  partOfSpeech: { type: String, required: true, trim: true },
  meaning: { type: String, required: true, trim: true },
  example: { type: String, required: true, trim: true },
  level: { type: String, required: true, trim: true },
  synonyms: { type: [String], default: [] },
  createdAt: { type: Date, default: Date.now },
});

export const wordOfDayModel = model<WordOfDayDocument>("wordOfDay", wordOfDaySchema);
