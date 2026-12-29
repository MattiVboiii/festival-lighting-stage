import { tempoFromInterOnsetIntervals } from "@/audio/analysis/rhythm";
import { resampleLinear } from "@/audio/resample";
import type { RhythmEstimate } from "@/audio/types";

export const BEATNET_SAMPLE_RATE = 22050;

export function installBeatNetFileFetchPolyfill(): void {
  if (typeof globalThis.fetch !== "function") {
    return;
  }
  const original = globalThis.fetch;
  if ((original as { __beatNetPolyfill?: boolean }).__beatNetPolyfill) {
    return;
  }
  const patched = async (
    input: RequestInfo | URL,
    init?: RequestInit,
  ): Promise<Response> => {
    const url =
      typeof input === "string"
        ? input
        : input instanceof URL
          ? input.href
          : input.url;
    if (url.startsWith("file:")) {
      const { readFileSync } = await import("node:fs");
      const { fileURLToPath } = await import("node:url");
      const buffer = readFileSync(fileURLToPath(url));
      return new Response(buffer);
    }
    return original(input, init);
  };
  (patched as { __beatNetPolyfill?: boolean }).__beatNetPolyfill = true;
  globalThis.fetch = patched as typeof fetch;
}

export function medianBeatInterval(beats: number[]): number {
  if (beats.length < 2) {
    return 0;
  }
  const intervals: number[] = [];
  for (let index = 1; index < beats.length; index += 1) {
    intervals.push((beats[index] ?? 0) - (beats[index - 1] ?? 0));
  }
  intervals.sort((a, b) => a - b);
  return intervals[Math.floor(intervals.length / 2)] ?? 0;
}

export function medianDownbeatPeriod(downbeats: number[]): number {
  if (downbeats.length < 2) {
    return 0;
  }
  const intervals: number[] = [];
  for (let index = 1; index < downbeats.length; index += 1) {
    intervals.push((downbeats[index] ?? 0) - (downbeats[index - 1] ?? 0));
  }
  intervals.sort((a, b) => a - b);
  return intervals[Math.floor(intervals.length / 2)] ?? 0;
}

export function bpmFromBeatTimes(beats: number[]): number {
  const fromIoI = tempoFromInterOnsetIntervals(beats, 65, 220);
  if (fromIoI) {
    return Number(fromIoI.toFixed(3));
  }
  const interval = medianBeatInterval(beats);
  if (interval <= 0) {
    return 0;
  }
  return Number((60 / interval).toFixed(3));
}

export function rhythmEstimateFromBeatNet(input: {
  beats: number[];
  downbeats: number[];
  beatConfidence?: number[];
}): RhythmEstimate {
  const beats = input.beats
    .filter((time) => Number.isFinite(time) && time >= 0)
    .sort((a, b) => a - b);
  const downbeats = input.downbeats
    .filter((time) => Number.isFinite(time) && time >= 0)
    .sort((a, b) => a - b);
  const bpm = bpmFromBeatTimes(beats);
  const avgConf =
    input.beatConfidence && input.beatConfidence.length > 0
      ? input.beatConfidence.reduce((sum, value) => sum + value, 0) /
        input.beatConfidence.length
      : 0.65;

  return {
    bpm,
    bpmConfidence: Math.max(0.35, Math.min(1, avgConf)),
    beats,
    downbeats,
    onsets: beats,
    engine: "beatnet-onnx",
  };
}

export function resampleForBeatNet(
  samples: Float32Array,
  sampleRate: number,
): Float32Array {
  if (sampleRate === BEATNET_SAMPLE_RATE) {
    return samples;
  }
  return resampleLinear(samples, sampleRate, BEATNET_SAMPLE_RATE);
}

export type BeatNetTracker = {
  analyze: (audio: Float32Array) => Promise<{
    beats: number[];
    downbeats: number[];
    beatConfidence: number[];
  }>;
  dispose: () => Promise<void>;
};

export async function createBeatNetTracker(input: {
  modelUrl: string;
  wasmPaths?: string;
}): Promise<BeatNetTracker> {
  const { createBeatNet } = await import("@jgorset/beatnet");
  const tracker = await createBeatNet({
    modelUrl: input.modelUrl,
    wasmPaths: input.wasmPaths,
  });
  return {
    analyze: async (audio) => {
      const result = await tracker.analyze(audio);
      return {
        beats: result.beats,
        downbeats: result.downbeats,
        beatConfidence: result.beatConfidence,
      };
    },
    dispose: () => tracker.dispose(),
  };
}

export async function estimateRhythmWithBeatNet(input: {
  samples: Float32Array;
  sampleRate: number;
  modelUrl: string;
  wasmPaths?: string;
}): Promise<RhythmEstimate> {
  const pcm = resampleForBeatNet(input.samples, input.sampleRate);
  const tracker = await createBeatNetTracker({
    modelUrl: input.modelUrl,
    wasmPaths: input.wasmPaths ?? "/ort/",
  });
  try {
    const result = await tracker.analyze(pcm);
    return rhythmEstimateFromBeatNet(result);
  } finally {
    await tracker.dispose();
  }
}

export function gridFromBeatNetRhythm(input: {
  rhythm: RhythmEstimate;
  durationSeconds: number;
}): { originSeconds: number; intervalSeconds: number; beats: number[] } {
  const beats = input.rhythm.beats.filter(
    (time) => time >= 0 && time <= input.durationSeconds + 1e-3,
  );
  const intervalSeconds =
    medianBeatInterval(beats) > 0
      ? medianBeatInterval(beats)
      : input.rhythm.bpm > 0
        ? 60 / input.rhythm.bpm
        : 0.5;
  const downbeats = (input.rhythm.downbeats ?? []).filter(
    (time) => time >= 0 && time <= input.durationSeconds + 1e-3,
  );
  const originSeconds =
    downbeats.length > 0
      ? downbeats[0] ?? 0
      : beats.length > 0
        ? beats[0] ?? 0
        : 0;
  return {
    originSeconds,
    intervalSeconds,
    beats:
      beats.length > 0
        ? beats
        : buildUniformBeats(originSeconds, intervalSeconds, input.durationSeconds),
  };
}

function buildUniformBeats(
  originSeconds: number,
  intervalSeconds: number,
  durationSeconds: number,
): number[] {
  const beats: number[] = [];
  for (
    let time = originSeconds;
    time <= durationSeconds + 1e-6;
    time += intervalSeconds
  ) {
    if (time >= 0) {
      beats.push(Number(time.toFixed(4)));
    }
  }
  return beats;
}

export function downbeatBarStarts(
  downbeats: number[],
  durationSeconds: number,
): number[] {
  const starts = downbeats
    .filter((time) => time >= 0 && time < durationSeconds - 0.05)
    .sort((a, b) => a - b);
  if (starts.length >= 2) {
    return starts;
  }
  return [];
}