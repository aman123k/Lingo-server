import { Worker } from "worker_threads";

/**
 * Runs Kokoro in a separate worker thread.
 * Speech generation is CPU-heavy (seconds per reply) and partly synchronous; running it on the main
 * thread froze every other API request (chat, feedback, history) while audio was being made.
 */

const MODEL_ID = "onnx-community/Kokoro-82M-v1.0-ONNX";

/**
 * Model precision. "fp32" is about 2x faster than "q8" on CPUs (measured on an Apple M1:
 * 4.1x vs 1.9x real time) but needs about 330 MB of RAM and disk instead of about 90 MB.
 * Set TTS_DTYPE=q8 on servers with little memory.
 */
const ALLOWED_DTYPES = new Set(["fp32", "fp16", "q8", "q4", "q4f16"]);
const MODEL_DTYPE = ALLOWED_DTYPES.has(process.env.TTS_DTYPE?.trim() ?? "")
  ? process.env.TTS_DTYPE!.trim()
  : "fp32";

// Plain CommonJS so it runs the same under ts-node (dev) and compiled JS (prod).
const WORKER_SOURCE = `
const { parentPort, workerData } = require("worker_threads");
const { KokoroTTS } = require(workerData.kokoroPath);

let ttsPromise = null;
const load = () => {
  if (!ttsPromise) {
    ttsPromise = KokoroTTS.from_pretrained(workerData.modelId, { dtype: workerData.dtype, device: "cpu" })
      .catch((err) => { ttsPromise = null; throw err; });
  }
  return ttsPromise;
};

// Jobs run one after another (ONNX already uses several CPU threads per job).
// "high" jobs (audio someone is waiting for right now) go ahead of "low" background prewarm jobs.
const high = [];
const low = [];
let running = false;
parentPort.on("message", (job) => {
  (job.priority === "low" ? low : high).push(job);
  if (!running) drain();
});

async function drain() {
  running = true;
  while (high.length || low.length) {
    const job = high.length ? high.shift() : low.shift();
    await handle(job);
  }
  running = false;
}

async function handle(job) {
  try {
    const tts = await load();
    if (job.type === "warm") {
      parentPort.postMessage({ id: job.id, ok: true });
      return;
    }
    const parts = [];
    let sampleRate = 24000;
    for (const chunk of job.chunks) {
      const out = await tts.generate(chunk, { voice: job.voice, speed: job.speed });
      parts.push(out.audio);
      sampleRate = out.sampling_rate || sampleRate;
    }
    const total = parts.reduce((n, p) => n + p.length, 0);
    const audio = new Float32Array(total);
    let offset = 0;
    for (const p of parts) { audio.set(p, offset); offset += p.length; }
    parentPort.postMessage({ id: job.id, ok: true, audio, sampleRate }, [audio.buffer]);
  } catch (err) {
    parentPort.postMessage({ id: job.id, ok: false, error: String((err && err.message) || err) });
  }
}
`;

interface Pending {
  resolve: (value: { audio: Float32Array; sampleRate: number }) => void;
  reject: (err: Error) => void;
}

let worker: Worker | null = null;
let nextId = 1;
const pending = new Map<number, Pending>();

const failAll = (err: Error) => {
  pending.forEach((p) => p.reject(err));
  pending.clear();
};

const getWorker = (): Worker => {
  if (worker) return worker;

  const w = new Worker(WORKER_SOURCE, {
    eval: true,
    workerData: {
      kokoroPath: require.resolve("kokoro-js"),
      modelId: MODEL_ID,
      dtype: MODEL_DTYPE,
    },
    // Keep the model's memory out of the main heap limits.
    resourceLimits: { maxOldGenerationSizeMb: 1024 },
  });

  w.on(
    "message",
    (msg: {
      id: number;
      ok: boolean;
      audio?: Float32Array;
      sampleRate?: number;
      error?: string;
    }) => {
      const job = pending.get(msg.id);
      if (!job) return;
      pending.delete(msg.id);
      if (msg.ok)
        job.resolve({
          audio: msg.audio ?? new Float32Array(0),
          sampleRate: msg.sampleRate ?? 24000,
        });
      else job.reject(new Error(msg.error || "Kokoro worker failed"));
    }
  );

  // If the worker dies, fail in-flight jobs; the next request starts a fresh worker.
  const reset = (err: Error) => {
    if (worker === w) worker = null;
    failAll(err);
  };
  w.on("error", (err) => reset(err instanceof Error ? err : new Error(String(err))));
  w.on("exit", (code) => reset(new Error(`Kokoro worker exited with code ${code}`)));

  worker = w;
  return w;
};

const send = <T>(job: Record<string, unknown>): Promise<T> =>
  new Promise((resolve, reject) => {
    const id = nextId++;
    pending.set(id, { resolve: resolve as Pending["resolve"], reject });
    getWorker().postMessage({ ...job, id });
  });

/** Generates speech for the given text chunks in the worker thread. */
export const generateInWorker = (
  chunks: string[],
  voice: string,
  speed: number,
  priority: "high" | "low" = "high"
) =>
  send<{ audio: Float32Array; sampleRate: number }>({
    type: "generate",
    chunks,
    voice,
    speed,
    priority,
  });

/** Loads the model in the background so the first user doesn't wait for it. */
export const warmWorker = () => send<void>({ type: "warm" });

/** Stops the worker (used on shutdown). */
export const stopWorker = async () => {
  const w = worker;
  worker = null;
  if (w) await w.terminate().catch(() => undefined);
};
