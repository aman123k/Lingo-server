import { config } from "dotenv";
import { ThinkingConfig } from "@google/genai";
import { conversationModel } from "../../model/conversationModel";
config();

// AI Message Role and Message Type Definitions
export type AIMsgRole = "user" | "model";
export type AIMsg = { role: AIMsgRole; content: string };

// Getting last 50 conversation messages, with optional extra filters (e.g. character, topic)
export const getLastConversations = async (
  userId: string,
  mode: string,
  extraFilter: Record<string, any> = {}
) => {
  const baseFilter: any = {
    userId,
    conversationMode: mode,
  };

  const queryFilter: any = { ...extraFilter };

  if (queryFilter.chatSessionId === "default") {
    delete queryFilter.chatSessionId;
    baseFilter.$or = [
      { chatSessionId: "default" },
      { chatSessionId: { $exists: false } },
      { chatSessionId: null },
      { chatSessionId: "" }
    ];
  }

  const conversations = await conversationModel
    .find({ ...queryFilter, ...baseFilter })
    .sort({ timestamp: -1 })
    .limit(50)
    .lean();
  // console.log("Conversations:", conversations);
  return conversations;
};

// Function to Build Contents for GenAI Client
export const buildContents = (messages: AIMsg[]) => {
  return messages
    .filter((m) => typeof m?.content === "string" && m.content.length > 0)
    .map((msg) => ({
      role: msg.role,
      parts: [{ text: msg.content }],
    }));
};

const GEMINI_MODELS = [
  "gemini-3-flash-preview",
  "gemini-2.5-flash",
  "gemini-3.1-flash-lite-preview",
] as const;

// Function to Generate Content from Messages
export const generateFromContents = async (
  contents: ReturnType<typeof buildContents>,
  systemInstruction: string
): Promise<string> => {
  // GenAI Client Setup
  const apiKey = process.env.GEMINI_API_KEY as string;
  const thinkingConfig: ThinkingConfig = { thinkingBudget: -1 };

  if (!apiKey) {
    throw new Error("Missing API key for Google GenAI");
  }
  // Dynamically import to avoid build/runtime ESM issues
  const { GoogleGenAI } = await import("@google/genai");

  // GenAI Client Initialization
  const genaiClient = new GoogleGenAI({
    apiKey: apiKey,
  });

  const config = {
    thinkingConfig,
    systemInstruction,
  };

  let lastError: unknown;
  for (const model of GEMINI_MODELS) {
    try {
      const response = await genaiClient.models.generateContentStream({
        model,
        config,
        contents,
      });

      let fullText = "";
      for await (const chunk of response) {
        if (chunk.text) {
          fullText += chunk.text;
        }
      }

      return fullText;
    } catch (err: any) {
      lastError = err;
      const status = err?.status;
      // Retry with next free-tier model only on transient rate-limit or availability errors
      if (status === 429 || status === 503) {
        continue;
      }
      throw err;
    }
  }

  throw lastError;
};
