/// <reference lib="webworker" />

import { runFullAnalysis } from "@/audio/analysis/runFullAnalysis";
import type { RhythmEstimate } from "@/audio/types";

interface AnalyzeRequest {
  type: "analyze" | "ping";
  requestId: string;
  samples?: Float32Array;
  sampleRate?: number;
  rhythm?: RhythmEstimate | null;
  modelUrl?: string;
}

self.onmessage = async (event: MessageEvent<AnalyzeRequest>) => {
  const data = event.data;
  if (!data) {
    return;
  }
  if (data.type === "ping") {
    self.postMessage({ type: "pong", requestId: data.requestId });
    return;
  }
  if (data.type !== "analyze" || !data.samples || !data.sampleRate || !data.modelUrl) {
    return;
  }

  try {
    const analysis = await runFullAnalysis({
      samples: data.samples,
      sampleRate: data.sampleRate,
      rhythm: data.rhythm ?? null,
      modelUrl: data.modelUrl,
      onProgress: (progress) => {
        self.postMessage({
          type: "progress",
          requestId: data.requestId,
          progress: progress.progress,
          message: progress.message,
        });
      },
    });
    self.postMessage({ type: "result", requestId: data.requestId, analysis });
  } catch (error) {
    self.postMessage({
      type: "error",
      requestId: data.requestId,
      message:
        error instanceof Error ? error.message : "Audio analysis failed.",
    });
  }
};
