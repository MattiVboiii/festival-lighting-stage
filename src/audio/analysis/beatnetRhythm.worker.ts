/// <reference lib="webworker" />

import {
  BEATNET_SAMPLE_RATE,
  resampleForBeatNet,
  rhythmEstimateFromBeatNet,
} from "@/audio/analysis/beatRhythm";
import { createBeatNet } from "@jgorset/beatnet";

interface RhythmRequest {
  type: "rhythm" | "ping";
  requestId: string;
  samples?: Float32Array;
  sampleRate?: number;
  modelUrl?: string;
  wasmPaths?: string;
}

let trackerPromise: ReturnType<typeof createBeatNet> | null = null;

function getTracker(modelUrl: string, wasmPaths: string) {
  if (!trackerPromise) {
    trackerPromise = createBeatNet({ modelUrl, wasmPaths });
  }
  return trackerPromise;
}

self.onmessage = async (event: MessageEvent<RhythmRequest>) => {
  const data = event.data;
  if (!data) {
    return;
  }
  if (data.type === "ping") {
    self.postMessage({ type: "pong", requestId: data.requestId });
    return;
  }
  if (data.type !== "rhythm" || !data.samples || !data.sampleRate || !data.modelUrl) {
    return;
  }

  try {
    const wasmPaths = data.wasmPaths ?? "/ort/";
    const pcm =
      data.sampleRate === BEATNET_SAMPLE_RATE
        ? data.samples
        : resampleForBeatNet(data.samples, data.sampleRate);
    const tracker = await getTracker(data.modelUrl, wasmPaths);
    const result = await tracker.analyze(pcm);
    const rhythm = rhythmEstimateFromBeatNet(result);
    self.postMessage({
      type: "rhythm",
      requestId: data.requestId,
      ...rhythm,
    });
  } catch (error) {
    self.postMessage({
      type: "error",
      requestId: data.requestId,
      message:
        error instanceof Error ? error.message : "BeatNet rhythm analysis failed.",
    });
  }
};