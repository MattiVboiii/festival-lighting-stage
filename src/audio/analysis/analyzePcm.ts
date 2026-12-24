import {
  detectBuildupRanges,
  detectDropRanges,
  extractBarFeatures,
  trailingSilenceStart,
} from "@/audio/analysis/bars";
import {
  classificationCapabilities,
  classifySounds,
  heuristicVocalProbabilities,
  mixVocalProbabilities,
  vocalEventsFromRegions,
  vocalRegionsFromProbabilities,
} from "@/audio/analysis/classify";
import {
  curvesFromFeatures,
  extractFrameFeatures,
} from "@/audio/analysis/features";
import {
  detectTransients,
  estimateRhythmFromFeatures,
  refineBeatGrid,
} from "@/audio/analysis/rhythm";
import { analysisNotes, detectSongSections } from "@/audio/analysis/sections";
import {
  AUDIO_ANALYSIS_VERSION,
  type AudioAnalysis,
  type BeatEvent,
  type RhythmEstimate,
  type TransientEvent,
} from "@/audio/types";
import { nowIso } from "@/core/ids";

export interface AnalyzePcmInput {
  samples: Float32Array;
  sampleRate: number;
  rhythm?: RhythmEstimate;
  vocalProbabilities?: Array<{ timeSeconds: number; probability: number }>;
  vocalsFromMl?: boolean;
}

function normalizeConfidence(value: number): number {
  if (!Number.isFinite(value) || value <= 0) {
    return 0;
  }
  if (value <= 1) {
    return value;
  }
  return Math.max(0, Math.min(1, value / 5.32));
}

function toBeatEvents(times: number[], confidence: number): BeatEvent[] {
  return times
    .filter((time) => Number.isFinite(time) && time >= 0)
    .sort((a, b) => a - b)
    .map((timeSeconds, index) => ({
      timeSeconds,
      index,
      confidence,
    }));
}

function toOnsetEvents(times: number[]): TransientEvent[] {
  return times
    .filter((time) => Number.isFinite(time) && time >= 0)
    .sort((a, b) => a - b)
    .map((timeSeconds) => ({
      timeSeconds,
      strength: 1,
      kind: "onset" as const,
    }));
}

export function analyzePcm(input: AnalyzePcmInput): AudioAnalysis {
  const durationSeconds = input.samples.length / Math.max(1, input.sampleRate);
  const features = extractFrameFeatures(input.samples, input.sampleRate);
  const curves = curvesFromFeatures(features);
  const fallbackRhythm = estimateRhythmFromFeatures(features);
  const rhythm = input.rhythm ?? fallbackRhythm;
  const transients = detectTransients(features);
  const onsetTimes =
    rhythm.onsets.length > 0 ? rhythm.onsets : fallbackRhythm.onsets;
  const vocalsFromMl = Boolean(input.vocalsFromMl && input.vocalProbabilities);
  const vocalProbabilities = vocalsFromMl
    ? mixVocalProbabilities(input.vocalProbabilities ?? [], features)
    : heuristicVocalProbabilities(features);
  const rawVocalRegions = vocalRegionsFromProbabilities(
    vocalProbabilities,
    vocalsFromMl ? "ml" : "heuristic-dsp",
  );
  const beatConfidence = normalizeConfidence(rhythm.bpmConfidence);
  const bpm = rhythm.bpm > 0 ? rhythm.bpm : fallbackRhythm.bpm;
  const grid = refineBeatGrid({
    bpm,
    beats: rhythm.beats,
    durationSeconds,
    lowFrequencyEnergy: features.lowFrequencyEnergy,
    times: features.times,
  });
  const beats = toBeatEvents(grid.beats, beatConfidence);
  const firstBeat = grid.originSeconds;
  const intervalSeconds = grid.intervalSeconds;
  const bars = extractBarFeatures({
    samples: input.samples,
    sampleRate: input.sampleRate,
    durationSeconds,
    originSeconds: grid.originSeconds,
    intervalSeconds,
    features,
  });
  const dropRanges = detectDropRanges(bars);
  const buildupRanges = detectBuildupRanges(bars, dropRanges);
  const silenceStart = trailingSilenceStart(bars, durationSeconds);
  const vocalRegions = rawVocalRegions.filter((region) => {
    if (silenceStart !== null && region.startSeconds >= silenceStart - 0.05) {
      return false;
    }
    const mid = (region.startSeconds + region.endSeconds) / 2;
    const inDrop = dropRanges.some(
      (range) => mid >= range.startSeconds && mid < range.endSeconds,
    );
    return !(inDrop && region.endSeconds - region.startSeconds < 2.2);
  });
  const soundEvents = [
    ...classifySounds(features),
    ...vocalEventsFromRegions(vocalRegions),
  ].sort((a, b) => a.timeSeconds - b.timeSeconds);

  const analysis: AudioAnalysis = {
    version: AUDIO_ANALYSIS_VERSION,
    analyzedAt: nowIso(),
    durationSeconds,
    sampleRate: input.sampleRate,
    engine: {
      rhythm: rhythm.engine,
      features: "dsp",
      vocals: vocalsFromMl ? "silero-vad" : "heuristic-dsp",
    },
    bpm,
    bpmConfidence: beatConfidence,
    beats,
    beatGrid: {
      bpm,
      originSeconds: firstBeat,
      intervalSeconds,
    },
    onsets: toOnsetEvents(onsetTimes),
    transients,
    rmsEnergy: curves.rmsEnergy,
    spectralEnergy: curves.spectralEnergy,
    lowFrequencyEnergy: curves.lowFrequencyEnergy,
    spectralFlux: curves.spectralFlux,
    frequencyDistribution: curves.frequencyDistribution,
    dynamicIntensity: curves.dynamicIntensity,
    soundEvents,
    vocalRegions,
    sections: [],
    classificationCapabilities: classificationCapabilities(vocalsFromMl),
    notes: [],
  };

  analysis.sections = detectSongSections({
    durationSeconds,
    rmsEnergy: analysis.rmsEnergy,
    lowFrequencyEnergy: analysis.lowFrequencyEnergy,
    spectralFlux: analysis.spectralFlux,
    onsetTimes,
    vocalRegions,
    soundEvents,
    dropRanges,
    buildupRanges,
    silenceStart,
  });
  analysis.notes = analysisNotes(analysis);
  return analysis;
}
