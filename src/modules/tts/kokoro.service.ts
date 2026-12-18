import crypto from "crypto";
import fs from "fs/promises";
import path from "path";
import { generateInWorker, warmWorker } from "./kokoroWorker";

const MAX_CHUNK_CHARS = 400;

/**
 * Warms the Kokoro model in the worker thread after startup.
 * Off by default in development (so nodemon restarts stay fast); set TTS_WARMUP=true to enable,
 * it is on by default when NODE_ENV=production.
 */
export const warmKokoro = (): void => {
  const enabled =
    process.env.TTS_WARMUP === "true" ||
    (process.env.TTS_WARMUP !== "false" && process.env.NODE_ENV === "production");
  if (!enabled) return;
  warmWorker()
    .then(() => console.log("Kokoro TTS model warmed and ready"))
    .catch((err) => console.warn("Kokoro TTS warmup failed (will retry on first request):", err));
};

// Identical requests that arrive while one is generating share the same promise.
const inFlight = new Map<string, Promise<Buffer>>();

/** Removes emojis and markdown symbols (* _ # `) before synthesis. */
export const cleanTtsText = (raw: string): string => {
  return raw
    .replace(/[\u2700-\u27BF]|[\uE000-\uF8FF]|[\uD83C-\uDBFF\uDC00-\uDFFF]/g, "")
    .replace(/\p{Extended_Pictographic}/gu, "")
    .replace(/[*_#`]/g, "")
    .replace(/\s+/g, " ")
    .trim();
};

/** Splits text longer than ~400 chars into sentence-sized chunks. */
const splitIntoChunks = (text: string, maxLen = MAX_CHUNK_CHARS): string[] => {
  if (text.length <= maxLen) return [text];

  const sentences = text.split(/(?<=[.!?])\s+/);
  const chunks: string[] = [];
  let current = "";

  for (const sentence of sentences) {
    if (!sentence) continue;

    if (sentence.length > maxLen) {
      if (current) {
        chunks.push(current);
        current = "";
      }
      // Break overly long sentences on whitespace
      const words = sentence.split(/\s+/);
      let part = "";
      for (const word of words) {
        if (part && part.length + 1 + word.length > maxLen) {
          chunks.push(part);
          part = word;
        } else {
          part = part ? `${part} ${word}` : word;
        }
      }
      if (part) chunks.push(part);
      continue;
    }

    if (current && current.length + 1 + sentence.length > maxLen) {
      chunks.push(current);
      current = sentence;
    } else {
      current = current ? `${current} ${sentence}` : sentence;
    }
  }

  if (current) chunks.push(current);
  return chunks;
};

// The first part is kept short so the first sound arrives quickly; later parts are longer.
const FIRST_PART_MIN_CHARS = 40;
const FIRST_PART_MAX_CHARS = 100;
// Parts grow gradually so each one is generated before the previous one finishes playing
// (generation runs at roughly 4x real time with the fp32 model).
const SECOND_PART_MAX_CHARS = 120;
const PART_MAX_CHARS = 260;

/**
 * Splits a reply into the parts the client plays one after another (`/api/tts?part=N`).
 * Every part except the last one is stable while text is still streaming in: adding text
 * never changes earlier parts, so they can be generated before the reply has finished.
 */
export const splitForSpeech = (raw: string): string[] => {
  const cleaned = cleanTtsText(raw);
  if (!cleaned) return [];

  const sentences = cleaned.split(/(?<=[.!?])\s+/).filter(Boolean);
  const parts: string[] = [];
  let current = "";

  for (const sentence of sentences) {
    const isFirst = parts.length === 0;
    const max = isFirst
      ? FIRST_PART_MAX_CHARS
      : parts.length === 1
        ? SECOND_PART_MAX_CHARS
        : PART_MAX_CHARS;

    // A short first part is closed as soon as it is long enough to sound natural.
    if (isFirst && current.length >= FIRST_PART_MIN_CHARS) {
      parts.push(current);
      current = "";
    }

    if (current && current.length + 1 + sentence.length > max) {
      parts.push(current);
      current = sentence;
    } else {
      current = current ? `${current} ${sentence}` : sentence;
    }
  }
  if (current) parts.push(current);

  // Very long sentences are still broken up inside the worker (splitIntoChunks).
  return parts;
};

/**
 * Starts generating audio for the given parts in the background so it is cached (or already
 * in progress) when the client asks for it. Errors are ignored: the request path retries.
 */
export const prewarmSpeech = (
  parts: string[],
  options: { voice: string; speed: number },
  alreadyStarted: Set<string>
): void => {
  parts.forEach((part, index) => {
    const key = `${options.voice}|${options.speed}|${part}`;
    if (alreadyStarted.has(key)) return;
    alreadyStarted.add(key);
    synthesize(part, { ...options, priority: index === 0 ? "high" : "low" }).catch(() => undefined);
  });
};

/** Encodes mono Float32 PCM samples into a 16-bit WAV Buffer. */
const encodeWav = (samples: Float32Array, sampleRate: number): Buffer => {
  const numChannels = 1;
  const bitsPerSample = 16;
  const byteRate = sampleRate * numChannels * (bitsPerSample / 8);
  const blockAlign = numChannels * (bitsPerSample / 8);
  const dataSize = samples.length * 2;
  const buffer = Buffer.alloc(44 + dataSize);

  buffer.write("RIFF", 0);
  buffer.writeUInt32LE(36 + dataSize, 4);
  buffer.write("WAVE", 8);
  buffer.write("fmt ", 12);
  buffer.writeUInt32LE(16, 16); // PCM chunk size
  buffer.writeUInt16LE(1, 20); // PCM format
  buffer.writeUInt16LE(numChannels, 22);
  buffer.writeUInt32LE(sampleRate, 24);
  buffer.writeUInt32LE(byteRate, 28);
  buffer.writeUInt16LE(blockAlign, 32);
  buffer.writeUInt16LE(bitsPerSample, 34);
  buffer.write("data", 36);
  buffer.writeUInt32LE(dataSize, 40);

  let offset = 44;
  for (let i = 0; i < samples.length; i++) {
    const clamped = Math.max(-1, Math.min(1, samples[i] ?? 0));
    buffer.writeInt16LE(clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff, offset);
    offset += 2;
  }

  return buffer;
};

const getTtsConfig = (options?: { voice?: string; speed?: number }) => {
  const voice = options?.voice?.trim() || process.env.TTS_VOICE?.trim() || "af_heart";
  const rawSpeed =
    options?.speed !== undefined ? options.speed : Number(process.env.TTS_SPEED ?? "1.0");
  const speed = Number.isFinite(rawSpeed) && rawSpeed > 0 ? rawSpeed : 1.0;
  const cacheDir = path.resolve(process.env.TTS_CACHE_DIR?.trim() || "./tts-cache");
  return { voice, speed, cacheDir };
};

/**
 * Synthesizes speech for `text` into a WAV Buffer, caching results on disk
 * by sha256(voice + speed + text). Generation runs one job at a time in a worker thread.
 */
export const synthesize = async (
  text: string,
  options?: { voice?: string; speed?: number; priority?: "high" | "low" }
): Promise<Buffer> => {
  const cleaned = cleanTtsText(text);
  if (!cleaned) {
    throw new Error("No speakable text after sanitization");
  }

  const { voice, speed, cacheDir } = getTtsConfig(options);
  const hash = crypto.createHash("sha256").update(`${voice}|${speed}|${cleaned}`).digest("hex");
  const cachePath = path.join(cacheDir, `${hash}.wav`);

  try {
    return await fs.readFile(cachePath);
  } catch {
    // Cache miss — generate below
  }

  const existing = inFlight.get(hash);
  if (existing) return existing;

  const job = (async () => {
    // Speech is generated in a worker thread so the API stays responsive.
    const { audio, sampleRate } = await generateInWorker(
      splitIntoChunks(cleaned),
      voice,
      speed,
      options?.priority ?? "high"
    );
    const wav = encodeWav(audio, sampleRate);
    await fs.mkdir(cacheDir, { recursive: true });
    await fs.writeFile(cachePath, wav);
    return wav;
  })();

  inFlight.set(hash, job);
  try {
    return await job;
  } finally {
    inFlight.delete(hash);
  }
};
