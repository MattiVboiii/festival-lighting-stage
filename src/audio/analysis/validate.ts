import { isFiniteNumber } from "@/core/math";
import {
  AUDIO_ANALYSIS_VERSION,
  type AudioAnalysis,
  type BeatEvent,
  type SongSection,
} from "@/audio/types";

export interface AnalysisValidationResult {
  ok: boolean;
  errors: string[];
}

function timestampsAreOrdered(times: number[]): boolean {
  for (let index = 1; index < times.length; index += 1) {
    if (times[index] < times[index - 1]) {
      return false;
    }
  }
  return true;
}

export function validateBeatEvents(beats: BeatEvent[], durationSeconds: number): string[] {
  const errors: string[] = [];
  if (!timestampsAreOrdered(beats.map((beat) => beat.timeSeconds))) {
    errors.push("Beat timestamps are not ordered.");
  }

  for (const beat of beats) {
    if (!isFiniteNumber(beat.timeSeconds) || beat.timeSeconds < 0 || beat.timeSeconds > durationSeconds + 0.05) {
      errors.push("Beat timestamp is outside the song duration.");
      break;
    }
  }

  return errors;
}

export function validateSongSections(sections: SongSection[], durationSeconds: number): string[] {
  const errors: string[] = [];
  if (sections.length === 0) {
    errors.push("No song sections were produced.");
    return errors;
  }

  const ordered = [...sections].sort((a, b) => a.startSeconds - b.startSeconds);
  if (ordered[0] && ordered[0].startSeconds > 0.05) {
    errors.push("The first section does not start at the beginning of the song.");
  }

  for (let index = 0; index < ordered.length; index += 1) {
    const section = ordered[index];
    if (!section) {
      continue;
    }
    if (section.endSeconds <= section.startSeconds) {
      errors.push("A section has a non-positive duration.");
    }
    if (section.confidence < 0 || section.confidence > 1) {
      errors.push("A section confidence is outside 0-1.");
    }
    const next = ordered[index + 1];
    if (next && Math.abs(next.startSeconds - section.endSeconds) > 0.03) {
      errors.push("Section boundaries are not contiguous.");
    }
  }

  const last = ordered.at(-1);
  if (last && Math.abs(last.endSeconds - durationSeconds) > 0.08) {
    errors.push("The last section does not reach the end of the song.");
  }

  return errors;
}

export function validateAudioAnalysis(analysis: AudioAnalysis): AnalysisValidationResult {
  const errors: string[] = [];

  if (analysis.version !== AUDIO_ANALYSIS_VERSION) {
    errors.push("Unsupported audio analysis version.");
  }
  if (!isFiniteNumber(analysis.bpm) || analysis.bpm <= 0) {
    errors.push("BPM estimate is missing or invalid.");
  }
  if (analysis.bpmConfidence < 0) {
    errors.push("BPM confidence is invalid.");
  }
  if (analysis.rmsEnergy.values.length === 0) {
    errors.push("RMS energy curve is empty.");
  }
  if (analysis.spectralFlux.values.length === 0) {
    errors.push("Spectral flux curve is empty.");
  }

  errors.push(...validateBeatEvents(analysis.beats, analysis.durationSeconds));
  errors.push(...validateSongSections(analysis.sections, analysis.durationSeconds));

  if (!timestampsAreOrdered(analysis.transients.map((event) => event.timeSeconds))) {
    errors.push("Transient timestamps are not ordered.");
  }

  return { ok: errors.length === 0, errors };
}
