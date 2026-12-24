import { ANALYSIS_SAMPLE_RATE } from "@/audio/formats";
import type { AudioAnalysis, RhythmEstimate } from "@/audio/types";

export interface AnalysisProgress {
  progress: number;
  message: string;
}

function waitForWorker<T>(
  worker: Worker,
  requestId: string,
  onProgress?: (progress: AnalysisProgress) => void,
): Promise<T> {
  return new Promise((resolve, reject) => {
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
      worker.removeEventListener("message", handleMessage);
      if (data.type === "error") {
        reject(new Error(data.message ?? "Worker failed."));
        return;
      }
      resolve((data.analysis ?? data) as T);
    };

    worker.addEventListener("message", handleMessage);
    worker.addEventListener("error", (event) => {
      worker.removeEventListener("message", handleMessage);
      reject(new Error(event.message || "Worker crashed."));
    });
  });
}

async function estimateRhythmInWorker(
  samples: Float32Array,
  sampleRate: number,
  onProgress?: (progress: AnalysisProgress) => void,
): Promise<RhythmEstimate | null> {
  onProgress?.({ progress: 0.04, message: "Estimating BPM and beats with Essentia.js" });
  const worker = new Worker("/workers/essentia-rhythm.worker.js");
  const requestId = crypto.randomUUID();
  const copy = samples.slice();

  try {
    const pending = waitForWorker<RhythmEstimate & { type: string }>(worker, requestId);
    worker.postMessage(
      { type: "rhythm", requestId, samples: copy, sampleRate, targetSampleRate: ANALYSIS_SAMPLE_RATE },
      [copy.buffer],
    );
    const result = await pending;
    return {
      bpm: result.bpm,
      bpmConfidence: result.bpmConfidence,
      beats: result.beats,
      onsets: result.onsets,
      engine: "essentia.js",
    };
  } catch {
    return null;
  } finally {
    worker.terminate();
  }
}

export async function analyzeSongLocally(
  samples: Float32Array,
  sampleRate: number,
  onProgress?: (progress: AnalysisProgress) => void,
): Promise<AudioAnalysis> {
  const rhythm = await estimateRhythmInWorker(samples, sampleRate, onProgress);
  onProgress?.({
    progress: 0.28,
    message: rhythm ? "Analyzing energy, transients, and structure" : "Essentia unavailable, using DSP rhythm fallback",
  });

  const worker = new Worker(new URL("./analysis.worker.ts", import.meta.url), { type: "module" });
  const requestId = crypto.randomUUID();
  const copy = samples.slice();

  try {
    const pending = waitForWorker<{ analysis: AudioAnalysis } | AudioAnalysis>(
      worker,
      requestId,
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
  } finally {
    worker.terminate();
  }
}
