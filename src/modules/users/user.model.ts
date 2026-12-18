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
  timezone?: string;
  xpTotal?: number;
  dailyGoal?: number;
  streak?: {
    current: number;
    longest: number;
    lastActiveDay?: string;
    freezeUsedWeek?: string;
  };
  voicePreferences?: {
    tutorVoice?: string;
    speed?: number;
    characterVoices?: boolean;
  };
  leagueBadges?: Array<{
    week: string;
    rank: 1 | 2 | 3;
    levelBucket: string;
    xp: number;
    awardedAt: Date;
  }>;
  showInLeague?: boolean;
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
  timezone: { type: String, default: "Asia/Kolkata", trim: true },
  xpTotal: { type: Number, default: 0 },
  dailyGoal: { type: Number, default: 10 },
  streak: {
    current: { type: Number, default: 0 },
    longest: { type: Number, default: 0 },
    lastActiveDay: { type: String, default: "" },
    freezeUsedWeek: { type: String, default: "" },
  },
  voicePreferences: {
    tutorVoice: { type: String, trim: true },
    speed: { type: Number },
    characterVoices: { type: Boolean, default: true },
  },
  leagueBadges: [
    {
      week: { type: String, required: true },
      rank: { type: Number, enum: [1, 2, 3], required: true },
      levelBucket: { type: String, required: true },
      xp: { type: Number, required: true },
      awardedAt: { type: Date, default: Date.now },
    },
  ],
  showInLeague: { type: Boolean, default: false },
  tokenVersion: { type: Number, default: 0 },
  isSurveyComplete: { type: Boolean, required: true },
  createdAt: {
    type: Date,
    default: Date.now,
  },
});

const userModel = model<userDocument>("user", userSchema);

export { User, userDocument, userModel };
