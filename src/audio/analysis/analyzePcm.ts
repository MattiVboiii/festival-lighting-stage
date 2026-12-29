import {
  beatLowEnvelope,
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
  type FrameFeatures,
} from "@/audio/analysis/features";
import { gridFromBeatNetRhythm } from "@/audio/analysis/beatRhythm";
import {
  detectKickTimes,
  detectTransients,
  estimateRhythmFromFeatures,
  finalizeBeatNetRhythm,
  kickAlignedEnvelope,
  refineBeatGrid,
  resolveTempo,
} from "@/audio/analysis/rhythm";
import { detectFakeDropRanges } from "@/audio/analysis/fakeDrops";
import { detectMusicGenre } from "@/audio/analysis/genre";
import { analysisNotes, detectSongSections } from "@/audio/analysis/sections";
import {
  dropsAlignedToBuildups,
  filterMajorDropRanges,
  suppressVocalsInDrops,
} from "@/audio/analysis/structure";
import {
  AUDIO_ANALYSIS_VERSION,
  type AudioAnalysis,
  type BeatEvent,
  type RhythmEstimate,
  type SoundEvent,
  type TransientEvent,
} from "@/audio/types";
import { createId, nowIso } from "@/core/ids";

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

function nearestBeat(beats: number[], timeSeconds: number): number | null {
  if (beats.length === 0) {
    return null;
  }
  let best = beats[0] ?? null;
  let bestDistance = Infinity;
  for (const beat of beats) {
    const distance = Math.abs(beat - timeSeconds);
    if (distance < bestDistance) {
      bestDistance = distance;
      best = beat;
    }
  }
  return bestDistance <= 0.09 ? best : null;
}

function percentile(values: number[], p: number): number {
  if (values.length === 0) {
    return 0;
  }
  const sorted = [...values].sort((a, b) => a - b);
  const index = Math.min(
    sorted.length - 1,
    Math.max(0, Math.round((sorted.length - 1) * p)),
  );
  return sorted[index] ?? 0;
}

function windowMax(
  values: number[],
  times: number[],
  startSeconds: number,
  endSeconds: number,
): number {
  let peak = 0;
  for (let index = 0; index < times.length; index += 1) {
    const time = times[index] ?? 0;
    if (time >= startSeconds && time <= endSeconds) {
      peak = Math.max(peak, values[index] ?? 0);
    }
  }
  return peak;
}

function kicksOnBeatGrid(beats: number[], features: FrameFeatures): number[] {
  const fluxFloor = percentile(features.lowFlux, 0.42);
  const lowDrive = percentile(features.lowFrequencyEnergy, 0.68);
  let lowPeak = 1e-9;
  for (const value of features.lowFrequencyEnergy) {
    lowPeak = Math.max(lowPeak, value);
  }
  const kicks: number[] = [];
  for (const beat of beats) {
    const beatFlux = windowMax(
      features.lowFlux,
      features.times,
      beat - 0.05,
      beat + 0.06,
    );
    const beatLow = windowMax(
      features.lowFrequencyEnergy,
      features.times,
      beat - 0.05,
      beat + 0.06,
    );
    const localFlux = Math.max(
      windowMax(features.lowFlux, features.times, beat - 2, beat + 2),
      1e-9,
    );
    const localLow = Math.max(
      windowMax(
        features.lowFrequencyEnergy,
        features.times,
        beat - 2,
        beat + 2,
      ),
      1e-9,
    );
    const localOnset =
      beatFlux >= localFlux * 0.34 && beatLow >= localLow * 0.28;
    const drivenLowEnd =
      beatLow >= Math.max(lowPeak * 0.18, lowDrive * 0.82) &&
      beatLow >= localLow * 0.74;
    if (
      drivenLowEnd ||
      (localOnset &&
        (beatFlux >= fluxFloor * 0.55 || beatLow >= lowPeak * 0.16))
    ) {
      kicks.push(beat);
    }
  }
  return kicks;
}

function uniqueDrumEvents(events: SoundEvent[]): SoundEvent[] {
  const kept: SoundEvent[] = [];
  const seen = new Set<string>();
  for (const entry of events) {
    if (entry.soundClass !== "kick" && entry.soundClass !== "snare") {
      kept.push(entry);
      continue;
    }
    const key = `${entry.soundClass}:${entry.timeSeconds.toFixed(4)}`;
    if (seen.has(key)) {
      continue;
    }
    seen.add(key);
    kept.push(entry);
  }
  return kept;
}

function alignDrumEvents(events: SoundEvent[], beats: number[]): SoundEvent[] {
  return events.flatMap((entry) => {
    if (entry.soundClass !== "kick" && entry.soundClass !== "snare") {
      return [entry];
    }
    const beat = nearestBeat(beats, entry.timeSeconds);
    if (beat === null) {
      return entry.soundClass === "kick" ? [] : [entry];
    }
    return [{ ...entry, timeSeconds: beat }];
  });
}

export function analyzePcm(input: AnalyzePcmInput): AudioAnalysis {
  const durationSeconds = input.samples.length / Math.max(1, input.sampleRate);
  const features = extractFrameFeatures(input.samples, input.sampleRate);
  const curves = curvesFromFeatures(features);
  const fallbackRhythm = estimateRhythmFromFeatures(features);
  const incoming = input.rhythm ?? fallbackRhythm;
  const rhythm =
    incoming.engine === "beatnet-onnx"
      ? finalizeBeatNetRhythm({
          rhythm: incoming,
          features,
          durationSeconds,
        })
      : resolveTempo({
          features,
          durationSeconds,
          rhythm: incoming,
        });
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
  const onsetEnvelope = kickAlignedEnvelope(features);
  const kickTimesForGrid = detectKickTimes(features);
  const grid =
    incoming.engine === "beatnet-onnx" && rhythm.beats.length > 4
      ? gridFromBeatNetRhythm({ rhythm, durationSeconds })
      : refineBeatGrid({
          bpm,
          beats: rhythm.beats,
          durationSeconds,
          onsetEnvelope,
          phaseEnvelope: features.lowFlux,
          times: features.times,
          kickTimes: kickTimesForGrid,
        });
  const beats = toBeatEvents(grid.beats, beatConfidence);
  const kickTimes = kicksOnBeatGrid(grid.beats, features);
  const bars = extractBarFeatures({
    samples: input.samples,
    sampleRate: input.sampleRate,
    durationSeconds,
    originSeconds: grid.originSeconds,
    intervalSeconds: grid.intervalSeconds,
    features,
    vocalRegions: rawVocalRegions,
    kickTimes,
    downbeatTimes: rhythm.downbeats,
  });
  const beatLow = beatLowEnvelope(grid.beats, features);
  const musicEndSeconds =
    trailingSilenceStart(bars, durationSeconds) ?? durationSeconds;
  const beatLowActive = beatLow.filter(
    (_, index) => (grid.beats[index] ?? 0) < musicEndSeconds,
  );
  const bassDrive = percentile(beatLowActive, 0.9);
  const bassOn = beatLow.map((value) => value > bassDrive * 0.55);
  const rawDropRanges = detectDropRanges(bars, {
    durationSeconds,
    beats: grid.beats,
    bassOn,
  });
  const buildupRanges = detectBuildupRanges(
    bars,
    rawDropRanges,
    durationSeconds,
  );
  const dropCandidates = filterMajorDropRanges(
    bars,
    rawDropRanges,
    buildupRanges,
  );
  let dropRanges =
    dropCandidates.length > 0
      ? dropCandidates
      : dropsAlignedToBuildups(buildupRanges, rawDropRanges);
  if (dropRanges.length === 0) {
    dropRanges = rawDropRanges;
  }
  const silenceStart = trailingSilenceStart(bars, durationSeconds);
  const vocalRegions = suppressVocalsInDrops(
    rawVocalRegions.filter((region) => {
      if (silenceStart !== null && region.startSeconds >= silenceStart - 0.05) {
        return false;
      }
      return true;
    }),
    dropRanges,
    bars,
  );
  const classified = classifySounds(features).filter(
    (entry) => entry.soundClass !== "kick",
  );
  const soundEvents = uniqueDrumEvents(
    alignDrumEvents(
      [
        ...classified,
        ...kickTimes.map((timeSeconds) => ({
          id: createId("snd"),
          timeSeconds,
          durationSeconds: 0.12,
          soundClass: "kick" as const,
          confidence: 0.78,
          source: "heuristic-dsp" as const,
        })),
        ...vocalEventsFromRegions(vocalRegions),
      ],
      grid.beats,
    ),
  ).sort((a, b) => a.timeSeconds - b.timeSeconds);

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
      originSeconds: grid.originSeconds,
      intervalSeconds: grid.intervalSeconds,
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
    musicGenre: "edm",
    classificationCapabilities: classificationCapabilities(vocalsFromMl),
    notes: [],
  };

  const fakeDropRanges =
    detectFakeDropRanges(bars, dropRanges);
  analysis.musicGenre = detectMusicGenre({
    bpm,
    bars,
    soundEvents,
    beatTimes: grid.beats,
    beatPeriodSeconds: grid.intervalSeconds,
    dropRanges,
    buildupRanges,
    vocalRegions,
  });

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
    fakeDropRanges,
    silenceStart,
    bars,
    musicGenre: analysis.musicGenre,
  });
  analysis.notes = analysisNotes(analysis);
  return analysis;
}
