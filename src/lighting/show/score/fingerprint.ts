import type { AudioAnalysis } from "@/audio/types";
import { beatTimesFromAnalysis } from "@/lighting/show/beatSync";
import {
  fingerprintHex,
  fnv1a32,
  mixHash,
  quantize,
} from "@/lighting/show/score/hash";
import {
  buildMusicalScore,
  measureScorePhrase,
  type MusicalScore,
} from "@/lighting/show/score/features";

function sampleCurve(values: number[], count: number): number[] {
  if (values.length === 0) {
    return Array.from({ length: count }, () => 0);
  }
  const samples: number[] = [];
  for (let index = 0; index < count; index += 1) {
    const position = (index / Math.max(1, count - 1)) * (values.length - 1);
    const left = Math.floor(position);
    const right = Math.min(values.length - 1, left + 1);
    const mix = position - left;
    const a = values[left] ?? 0;
    const b = values[right] ?? a;
    samples.push(a + (b - a) * mix);
  }
  return samples;
}

export function songFingerprint(
  analysis: AudioAnalysis,
  score: MusicalScore = buildMusicalScore(analysis),
): string {
  let hash = fnv1a32("fls-song-v1");
  hash = mixHash(hash, Math.round(analysis.durationSeconds * 1000));
  hash = mixHash(hash, Math.round(analysis.bpm * 100));
  hash = mixHash(hash, Math.round(analysis.bpmConfidence * 1000));
  hash = mixHash(hash, analysis.beats.length);
  hash = mixHash(hash, analysis.soundEvents.length);
  hash = mixHash(hash, analysis.sections.length);

  for (const time of beatTimesFromAnalysis(analysis)) {
    hash = mixHash(hash, Math.round(time * 1000));
  }
  for (const value of sampleCurve(score.energy.values, 48)) {
    hash = fnv1a32(quantize(value, 3), hash);
  }
  for (const value of sampleCurve(score.low.values, 32)) {
    hash = fnv1a32(quantize(value, 3), hash);
  }
  for (const value of sampleCurve(score.flux.values, 32)) {
    hash = fnv1a32(quantize(value, 3), hash);
  }
  for (const event of analysis.soundEvents) {
    hash = fnv1a32(
      `${event.soundClass}:${quantize(event.timeSeconds, 3)}:${quantize(event.confidence, 2)}:${event.source}`,
      hash,
    );
  }
  for (const region of analysis.vocalRegions) {
    hash = fnv1a32(
      `${quantize(region.startSeconds, 3)}:${quantize(region.endSeconds, 3)}:${quantize(region.confidence, 2)}:${region.source}`,
      hash,
    );
  }
  for (const section of analysis.sections) {
    hash = fnv1a32(
      `${section.kind}:${quantize(section.startSeconds, 3)}:${quantize(section.endSeconds, 3)}:${quantize(section.confidence, 2)}`,
      hash,
    );
  }
  for (const section of analysis.sections) {
    const features = measureScorePhrase(
      analysis,
      score,
      section.startSeconds,
      section.endSeconds,
    );
    hash = fnv1a32(
      [
        features.shape,
        quantize(features.energy),
        quantize(features.energySlope),
        quantize(features.novelty),
        quantize(features.kickRate),
        quantize(features.vocal),
      ].join(":"),
      hash,
    );
  }
  for (const bar of score.bars) {
    hash = fnv1a32(
      [
        quantize(bar.energy),
        quantize(bar.low),
        quantize(bar.flux),
        quantize(bar.slope),
        quantize(bar.novelty),
      ].join(":"),
      hash,
    );
  }
  return fingerprintHex(hash);
}

export function songFingerprintKey(fingerprint: string): number {
  return fnv1a32(fingerprint);
}
