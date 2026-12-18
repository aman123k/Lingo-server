import { Document, model, Schema } from "mongoose";

interface User {
  name: string;
  email: string;
  password: string;
  loginWith: string;
  languageLevel: string;
  learningGoal: string;
  learningReason: string;
  learningStyle: string;
  ageGroup: string;
  isSurveyComplete: boolean;
  translationLanguage: string;
  practiceFrequency: string;
  subscriptionPlan: "free" | "gold" | "platinum";
  subscriptionExpiresAt?: Date | null;
  isGuest?: boolean;
  guestExpiresAt?: Date | null;
  voicePreferences?: {
    tutorVoice?: string;
    speed?: number;
    characterVoices?: boolean;
  };
  // Incremented on logout / password change to revoke every previously issued token.
  tokenVersion: number;
  createdAt: Date;
}

interface userDocument extends User, Document {}

const userSchema = new Schema<userDocument>({
  name: { type: String, required: true, trim: true },
  email: {
    type: String,
    required: true,
    unique: true,
    trim: true,
    lowercase: true,
  },
  // Never returned by queries unless explicitly requested with .select("+password").
  password: { type: String, trim: true, select: false },
  loginWith: { type: String, trim: true },
  languageLevel: { type: String, trim: true },
  learningGoal: { type: String, trim: true },
  learningReason: { type: String, trim: true },
  learningStyle: { type: String, trim: true },
  ageGroup: { type: String, trim: true },
  translationLanguage: { type: String, trim: true },
  practiceFrequency: { type: String, trim: true },
  subscriptionPlan: {
    type: String,
    enum: ["free", "gold", "platinum"],
    default: "free",
  },
  subscriptionExpiresAt: { type: Date, default: null },
  isGuest: { type: Boolean, default: false },
  guestExpiresAt: { type: Date, default: null },
  voicePreferences: {
    tutorVoice: { type: String, trim: true },
    speed: { type: Number },
    characterVoices: { type: Boolean, default: true },
  },
  tokenVersion: { type: Number, default: 0 },
  isSurveyComplete: { type: Boolean, required: true },
  createdAt: {
    type: Date,
    default: Date.now,
  },
});

const userModel = model<userDocument>("user", userSchema);

export { User, userDocument, userModel };
