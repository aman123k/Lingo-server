import { config } from "dotenv";
config();

const TRANSLATE_MODELS = [
  "gemini-3-flash-preview",
  "gemini-2.5-flash",
  "gemini-3.1-flash-lite-preview",
] as const;

// Function to Generate Content from Messages
export const generateTranslateContents = async (
  contents: string,
  systemInstruction: string
): Promise<string> => {
  // GenAI Client Setup
  const apiKey = process.env.GEMINI_API_KEY as string;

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
    systemInstruction,
    temperature: 0,
    topP: 1,
    maxOutputTokens: 2048,
  };

  let lastError: unknown;
  for (const model of TRANSLATE_MODELS) {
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
      if (status === 429 || status === 503) {
        continue;
      }
      throw err;
    }
  }

  throw lastError;
};
