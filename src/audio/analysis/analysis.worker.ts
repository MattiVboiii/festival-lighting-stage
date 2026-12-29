/// <reference lib="webworker" />

import { runFullAnalysis } from "@/audio/analysis/runFullAnalysis";
import type { RhythmEstimate } from "@/audio/types";

interface AnalyzeRequest {
  type: "analyze" | "ping" | "cancel";
  requestId: string;
  samples?: Float32Array;
  sampleRate?: number;
  rhythm?: RhythmEstimate | null;
  modelUrl?: string;
}

const cancelled = new Set<string>();
const controllers = new Map<string, AbortController>();

self.onmessage = async (event: MessageEvent<AnalyzeRequest>) => {
  const data = event.data;
  if (!data) {
    return;
  }
  if (data.type === "ping") {
    self.postMessage({ type: "pong", requestId: data.requestId });
    return;
  }
  if (data.type === "cancel") {
    cancelled.add(data.requestId);
    controllers.get(data.requestId)?.abort();
    return;
  }
  if (data.type !== "analyze" || !data.samples || !data.sampleRate || !data.modelUrl) {
    return;
  }

  const controller = new AbortController();
  controllers.set(data.requestId, controller);

  try {
    const analysis = await runFullAnalysis({
      samples: data.samples,
      sampleRate: data.sampleRate,
      rhythm: data.rhythm ?? null,
      modelUrl: data.modelUrl,
      signal: controller.signal,
      onProgress: (progress) => {
        if (cancelled.has(data.requestId)) {
          return;
        }
        self.postMessage({
          type: "progress",
          requestId: data.requestId,
          progress: progress.progress,
          message: progress.message,
        });
      },
    });
    if (cancelled.has(data.requestId)) {
      cancelled.delete(data.requestId);
      self.postMessage({
        type: "error",
        requestId: data.requestId,
        message: "Analysis cancelled.",
      });
      return;
    }
    self.postMessage({ type: "result", requestId: data.requestId, analysis });
  } catch (error) {
    const aborted =
      (error instanceof DOMException && error.name === "AbortError") ||
      cancelled.has(data.requestId);
    self.postMessage({
      type: "error",
      requestId: data.requestId,
      message: aborted
        ? "Analysis cancelled."
        : error instanceof Error
          ? error.message
          : "Audio analysis failed.",
    });
  } finally {
    controllers.delete(data.requestId);
    cancelled.delete(data.requestId);
  }
};
