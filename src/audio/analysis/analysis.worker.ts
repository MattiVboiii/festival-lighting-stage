/// <reference lib="webworker" />

import { analyzePcm } from "@/audio/analysis/analyzePcm";
import { ANALYSIS_SAMPLE_RATE } from "@/audio/formats";
import { runSileroVad } from "@/audio/analysis/vad";
import { resampleLinear } from "@/audio/resample";
import type { RhythmEstimate } from "@/audio/types";

interface AnalyzeRequest {
  type: "analyze";
  requestId: string;
  samples: Float32Array;
  sampleRate: number;
  rhythm: RhythmEstimate | null;
  modelUrl: string;
}

function postProgress(
  requestId: string,
  progress: number,
  message: string,
): void {
  self.postMessage({ type: "progress", requestId, progress, message });
}

self.onmessage = async (event: MessageEvent<AnalyzeRequest>) => {
  const data = event.data;
  if (!data || data.type !== "analyze") {
    return;
  }

  try {
    postProgress(data.requestId, 0.08, "Preparing audio for local analysis");
    const analysisRate =
      data.sampleRate === ANALYSIS_SAMPLE_RATE
        ? data.sampleRate
        : ANALYSIS_SAMPLE_RATE;
    const analysisSamples =
      analysisRate === data.sampleRate
        ? data.samples
        : resampleLinear(data.samples, data.sampleRate, analysisRate);

    let vocalProbabilities:
      | Array<{ timeSeconds: number; probability: number }>
      | undefined;
    let vocalsFromMl = false;

    let vocalError: string | null = null;
    try {
      postProgress(data.requestId, 0.18, "Running local vocal activity model");
      const modelResponse = await fetch(data.modelUrl);
      if (!modelResponse.ok) {
        throw new Error("Vocal activity model could not be loaded.");
      }
      const modelBuffer = await modelResponse.arrayBuffer();
      const samples16k = resampleLinear(analysisSamples, analysisRate, 16000);
      vocalProbabilities = await runSileroVad(
        samples16k,
        modelBuffer,
        "/ort/",
        (progress) => {
          postProgress(
            data.requestId,
            0.18 + progress * 0.4,
            "Running local vocal activity model",
          );
        },
      );
      vocalsFromMl = true;
    } catch (error) {
      vocalsFromMl = false;
      vocalProbabilities = undefined;
      vocalError =
        error instanceof Error ? error.message : "Vocal activity model failed.";
    }

    postProgress(
      data.requestId,
      0.62,
      "Detecting sections and classifying sounds",
    );
    const analysis = analyzePcm({
      samples: analysisSamples,
      sampleRate: analysisRate,
      rhythm: data.rhythm ?? undefined,
      vocalProbabilities,
      vocalsFromMl,
    });

    if (vocalError) {
      analysis.notes = [
        ...analysis.notes,
        `Local VAD model did not run: ${vocalError}`,
      ];
    }

    postProgress(data.requestId, 1, "Analysis complete");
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
