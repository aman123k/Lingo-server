import mongoose, { Document, model, Schema } from "mongoose";

export type XpEventType =
  | "message_sent"
  | "mistake_free"
  | "mistake_reviewed"
  | "mission_complete"
  | "daily_goal"
  | "placement_test"
  | "session_summary"
  | "debate_score"
  | "word_review";

export interface XpEvent {
  userId: mongoose.Types.ObjectId;
  type: XpEventType;
  amount: number;
  refId: string;
  createdAt: Date;
}

export interface XpEventDocument extends XpEvent, Document {}

const xpEventSchema = new Schema<XpEventDocument>({
  userId: { type: Schema.Types.ObjectId, required: true, ref: "user" },
  type: {
    type: String,
    required: true,
    enum: [
      "message_sent",
      "mistake_free",
      "mistake_reviewed",
      "mission_complete",
      "daily_goal",
      "placement_test",
      "session_summary",
      "debate_score",
      "word_review",
    ],
  },
  amount: { type: Number, required: true },
  refId: { type: String, required: true, trim: true },
  createdAt: { type: Date, default: Date.now },
});

xpEventSchema.index({ userId: 1, type: 1, refId: 1 }, { unique: true });

export const xpEventModel = model<XpEventDocument>("xpEvent", xpEventSchema);
