import mongoose from "mongoose";
import { ConversationMode } from "./conversation.model";
import { isObjectId } from "../../shared/validate";

export const ALL_MODES: ConversationMode[] = [
  "chat",
  "character",
  "roleplay",
  "debate",
  "business",
  "vocab",
  "story",
  "travel",
  "interview",
  "negotiation",
  "presentation",
];

const ID_FIELDS = ["characterId", "debateId", "roleplayId", "travelId"] as const;
const TEXT_FIELDS = ["characterName", "topic", "scenario"] as const;

/** Reads ?mode=… and returns it only when it's a known mode (first value if repeated). */
export const parseMode = (value: unknown): ConversationMode | null => {
  const mode = Array.isArray(value) ? value[0] : value;
  return typeof mode === "string" && (ALL_MODES as string[]).includes(mode)
    ? (mode as ConversationMode)
    : null;
};

/**
 * Builds the filter that scopes a conversation (which character / debate / roleplay / travel).
 * Only plain strings are accepted, so query operators like ?topic[$ne]=x can't be injected.
 */
export const scopeFilter = (
  query: Record<string, unknown>,
  options: { includeText?: boolean } = {}
) => {
  const filter: Record<string, unknown> = {};
  for (const field of ID_FIELDS) {
    const value = query[field];
    if (isObjectId(value)) filter[field] = new mongoose.Types.ObjectId(value);
  }
  if (options.includeText) {
    for (const field of TEXT_FIELDS) {
      const value = query[field];
      if (typeof value === "string" && value.length <= 200) filter[field] = value;
    }
  }
  return filter;
};

/** Filter for one chat session; "default" also matches messages saved before sessions existed. */
export const sessionFilter = (sessionId: string): Record<string, unknown> =>
  sessionId === "default"
    ? {
        $or: [
          { chatSessionId: "default" },
          { chatSessionId: { $exists: false } },
          { chatSessionId: null },
          { chatSessionId: "" },
        ],
      }
    : { chatSessionId: sessionId };
