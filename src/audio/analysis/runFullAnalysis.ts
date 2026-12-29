import { analyzePcm } from "@/audio/analysis/analyzePcm";
import { runSileroVad } from "@/audio/analysis/vad";
import { throwIfAborted, yieldToMain } from "@/audio/analysis/yieldMain";
import { ANALYSIS_SAMPLE_RATE } from "@/audio/formats";
import { resampleLinear } from "@/audio/resample";
import type { AudioAnalysis, RhythmEstimate } from "@/audio/types";

export interface FullAnalysisProgress {
  progress: number;
  message: string;
}

export async function runFullAnalysis(input: {
  samples: Float32Array;
  sampleRate: number;
  rhythm: RhythmEstimate | null;
  modelUrl: string;
  wasmPaths?: string;
  onProgress?: (progress: FullAnalysisProgress) => void;
  signal?: AbortSignal;
}): Promise<AudioAnalysis> {
  throwIfAborted(input.signal);
  input.onProgress?.({
    progress: 0.08,
    message: "Preparing audio for local analysis",
  });
  await yieldToMain();
  const analysisRate =
    input.sampleRate === ANALYSIS_SAMPLE_RATE
      ? input.sampleRate
      : ANALYSIS_SAMPLE_RATE;
  const analysisSamples =
    analysisRate === input.sampleRate
      ? input.samples
      : resampleLinear(input.samples, input.sampleRate, analysisRate);

  let vocalProbabilities:
    | Array<{ timeSeconds: number; probability: number }>
    | undefined;
  let vocalsFromMl = false;
  let vocalError: string | null = null;

  try {
    throwIfAborted(input.signal);
    input.onProgress?.({
      progress: 0.18,
      message: "Running local vocal activity model",
    });
    await yieldToMain();
    const modelResponse = await fetch(input.modelUrl);
    if (!modelResponse.ok) {
      throw new Error("Vocal activity model could not be loaded.");
    }
    const modelBuffer = await modelResponse.arrayBuffer();
    const samples16k = resampleLinear(analysisSamples, analysisRate, 16000);
    vocalProbabilities = await runSileroVad(
      samples16k,
      modelBuffer,
      input.wasmPaths ?? "/ort/",
      (progress) => {
        input.onProgress?.({
          progress: 0.18 + progress * 0.4,
          message: "Running local vocal activity model",
        });
      },
    );
    vocalsFromMl = true;
  } catch (error) {
    vocalsFromMl = false;
    vocalProbabilities = undefined;
    vocalError =
      error instanceof Error ? error.message : "Vocal activity model failed.";
  }

  throwIfAborted(input.signal);
  input.onProgress?.({
    progress: 0.62,
    message: "Detecting kicks, vocals, build-ups, drops, and song form",
  });
  await yieldToMain();
  const analysis = analyzePcm({
    samples: analysisSamples,
    sampleRate: analysisRate,
    rhythm: input.rhythm ?? undefined,
    vocalProbabilities,
    vocalsFromMl,
  });

  if (vocalError) {
    analysis.notes = [
      ...analysis.notes,
      `Local VAD model did not run: ${vocalError}`,
    ];
  }

  input.onProgress?.({ progress: 1, message: "Analysis complete" });
  return analysis;
}
