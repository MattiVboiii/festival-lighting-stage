import { estimateRhythmWithBeatNet } from "@/audio/analysis/beatRhythm";
import { estimateRhythmFromFeatures } from "@/audio/analysis/rhythm";
import { extractFrameFeatures } from "@/audio/analysis/features";
import { runFullAnalysis } from "@/audio/analysis/runFullAnalysis";
import { throwIfAborted, yieldToMain } from "@/audio/analysis/yieldMain";
import { ANALYSIS_SAMPLE_RATE } from "@/audio/formats";
import { resampleLinear } from "@/audio/resample";
import type { AudioAnalysis, RhythmEstimate } from "@/audio/types";

export interface AnalysisProgress {
  progress: number;
  message: string;
}

const WORKER_PING_MS = 1600;
const RHYTHM_TIMEOUT_MS = 120000;
const ANALYSIS_TIMEOUT_MS = 180000;

const BEATNET_MODEL_URL = "/models/beatnet.onnx";

let activeWorker: Worker | null = null;
let activeAbort: AbortController | null = null;

export function cancelSongAnalysis(): void {
  activeAbort?.abort();
  activeWorker?.terminate();
  activeWorker = null;
}

function waitForWorker<T>(
  worker: Worker,
  requestId: string,
  timeoutMs: number,
  onProgress?: (progress: AnalysisProgress) => void,
): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = window.setTimeout(() => {
      cleanup();
      reject(new Error("Analysis worker timed out."));
    }, timeoutMs);

    const cleanup = () => {
      window.clearTimeout(timer);
      worker.removeEventListener("message", handleMessage);
    };

    const handleMessage = (event: MessageEvent) => {
      const data = event.data as {
        type?: string;
        requestId?: string;
        progress?: number;
        message?: string;
        analysis?: T;
      };
      if (data.requestId !== requestId) {
        return;
      }
      if (data.type === "progress" && onProgress && data.message) {
        onProgress({ progress: data.progress ?? 0, message: data.message });
        return;
      }
      if (data.type === "pong") {
        cleanup();
        resolve(data as T);
        return;
      }
      cleanup();
      if (data.type === "error") {
        reject(new Error(data.message ?? "Worker failed."));
        return;
      }
      resolve((data.analysis ?? data) as T);
    };

    worker.addEventListener("message", handleMessage);
    worker.addEventListener("error", (event) => {
      cleanup();
      reject(new Error(event.message || "Worker crashed."));
    });
  });
}

async function pingWorker(worker: Worker): Promise<boolean> {
  const requestId = crypto.randomUUID();
  try {
    const pending = waitForWorker(worker, requestId, WORKER_PING_MS);
    worker.postMessage({ type: "ping", requestId });
    await pending;
    return true;
  } catch {
    return false;
  }
}

async function estimateRhythmInWorker(
  samples: Float32Array,
  sampleRate: number,
  onProgress?: (progress: AnalysisProgress) => void,
): Promise<RhythmEstimate | null> {
  onProgress?.({
    progress: 0.04,
    message: "Estimating BPM, beats, and downbeats with BeatNet ONNX",
  });
  const worker = new Worker(
    new URL("./beatnetRhythm.worker.ts", import.meta.url),
    { type: "module" },
  );
  const requestId = crypto.randomUUID();
  const copy = samples.slice();

  try {
    if (!(await pingWorker(worker))) {
      return null;
    }
    const pending = waitForWorker<RhythmEstimate & { type: string }>(
      worker,
      requestId,
      RHYTHM_TIMEOUT_MS,
    );
    worker.postMessage(
      {
        type: "rhythm",
        requestId,
        samples: copy,
        sampleRate,
        modelUrl: BEATNET_MODEL_URL,
        wasmPaths: "/ort/",
      },
      [copy.buffer],
    );
    const result = await pending;
    return {
      bpm: result.bpm,
      bpmConfidence: result.bpmConfidence,
      beats: result.beats,
      downbeats: result.downbeats,
      onsets: result.onsets,
      engine: "beatnet-onnx",
    };
  } catch {
    return null;
  } finally {
    worker.terminate();
  }
}

async function estimateRhythm(
  samples: Float32Array,
  sampleRate: number,
  onProgress?: (progress: AnalysisProgress) => void,
): Promise<RhythmEstimate> {
  const workerRhythm = await estimateRhythmInWorker(
    samples,
    sampleRate,
    onProgress,
  );
  if (workerRhythm) {
    return workerRhythm;
  }

  onProgress?.({
    progress: 0.12,
    message: "Running BeatNet ONNX on the main thread",
  });
  try {
    return await estimateRhythmWithBeatNet({
      samples,
      sampleRate,
      modelUrl: BEATNET_MODEL_URL,
      wasmPaths: "/ort/",
    });
  } catch {
    onProgress?.({
      progress: 0.16,
      message: "BeatNet unavailable, using DSP rhythm fallback",
    });
    const analysisSamples =
      sampleRate === ANALYSIS_SAMPLE_RATE
        ? samples
        : resampleLinear(samples, sampleRate, ANALYSIS_SAMPLE_RATE);
    const features = extractFrameFeatures(analysisSamples, ANALYSIS_SAMPLE_RATE);
    return estimateRhythmFromFeatures(features);
  }
}

async function analyzeInWorker(
  samples: Float32Array,
  sampleRate: number,
  rhythm: RhythmEstimate,
  onProgress?: (progress: AnalysisProgress) => void,
): Promise<AudioAnalysis | null> {
  const worker = new Worker(new URL("./analysis.worker.ts", import.meta.url), {
    type: "module",
  });
  activeWorker = worker;
  const requestId = crypto.randomUUID();
  const copy = samples.slice();

  try {
    if (!(await pingWorker(worker))) {
      return null;
    }
    const pending = waitForWorker<{ analysis: AudioAnalysis } | AudioAnalysis>(
      worker,
      requestId,
      ANALYSIS_TIMEOUT_MS,
      onProgress,
    );
    worker.postMessage(
      {
        type: "analyze",
        requestId,
        samples: copy,
        sampleRate,
        rhythm,
        modelUrl: "/models/silero_vad_16k_op15.onnx",
      },
      [copy.buffer],
    );
    const result = await pending;
    if ("analysis" in result && result.analysis) {
      return result.analysis;
    }
    return result as AudioAnalysis;
  } catch {
    return null;
  } finally {
    worker.terminate();
    if (activeWorker === worker) {
      activeWorker = null;
    }
  }
}

export async function analyzeSongLocally(
  samples: Float32Array,
  sampleRate: number,
  onProgress?: (progress: AnalysisProgress) => void,
  signal?: AbortSignal,
): Promise<AudioAnalysis> {
  activeAbort = new AbortController();
  const abort = signal ?? activeAbort.signal;
  throwIfAborted(abort);
  const rhythm = await estimateRhythm(samples, sampleRate, onProgress);
  throwIfAborted(abort);
  onProgress?.({
    progress: 0.28,
    message: "Analyzing energy, vocals, and song structure",
  });

  let workerAnalysis = await analyzeInWorker(
    samples,
    sampleRate,
    rhythm,
    onProgress,
  );
  throwIfAborted(abort);
  if (!workerAnalysis) {
    onProgress?.({
      progress: 0.3,
      message: "Retrying analysis worker",
    });
    workerAnalysis = await analyzeInWorker(
      samples,
      sampleRate,
      rhythm,
      onProgress,
    );
  }
  if (workerAnalysis) {
    return workerAnalysis;
  }

  onProgress?.({
    progress: 0.32,
    message: "Worker unavailable, analyzing on the main thread",
  });
  await yieldToMain();
  throwIfAborted(abort);
  return runFullAnalysis({
    samples,
    sampleRate,
    rhythm,
    modelUrl: "/models/silero_vad_16k_op15.onnx",
    onProgress,
    signal: abort,
  });
}