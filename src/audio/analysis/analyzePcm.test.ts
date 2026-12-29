import { analyzePcm } from "@/audio/analysis/analyzePcm";
import { replaceSectionBoundary } from "@/audio/analysis/sections";
import type { RhythmEstimate } from "@/audio/types";
import {
  validateAudioAnalysis,
  validateBeatEvents,
  validateSongSections,
} from "@/audio/analysis/validate";
import { readMp3FormatInfo } from "@/audio/mp3";
import {
  createClickTrack,
  createFestivalFormTrack,
  createHardDanceTrack,
  createStructuredTrack,
  TEST_SAMPLE_RATE,
} from "@/audio/testFixtures";
import { decodeWavPcm, encodeWavPcm16, readWavFormatInfo } from "@/audio/wav";
import { describe, expect, it } from "vitest";

describe("local audio analysis", () => {
  it("analyzes a real PCM click track and returns ordered beats", () => {
    const samples = createClickTrack();
    const analysis = analyzePcm({ samples, sampleRate: TEST_SAMPLE_RATE });
    const validation = validateAudioAnalysis(analysis);

    expect(validation.ok).toBe(true);
    expect(analysis.beats.length).toBeGreaterThan(4);
    expect(
      validateBeatEvents(analysis.beats, analysis.durationSeconds),
    ).toEqual([]);
    expect(analysis.rmsEnergy.values.length).toBeGreaterThan(10);
    expect(analysis.transients.length).toBeGreaterThan(0);
    expect(analysis.bpm).toBeGreaterThan(70);
    expect(analysis.bpm).toBeLessThan(180);
    const intervals = analysis.beats
      .slice(1)
      .map((beat, index) => beat.timeSeconds - (analysis.beats[index]?.timeSeconds ?? 0));
    const meanInterval =
      intervals.reduce((sum, value) => sum + value, 0) / Math.max(1, intervals.length);
    expect(
      intervals.every((interval) => Math.abs(interval - meanInterval) < 0.02),
    ).toBe(true);
  });

  it("round-trips a generated WAV through the local decoder before analysis", () => {
    const original = createClickTrack({ durationSeconds: 4 });
    const decoded = decodeWavPcm(encodeWavPcm16(original, TEST_SAMPLE_RATE));
    const analysis = analyzePcm({
      samples: decoded.samples,
      sampleRate: decoded.sampleRate,
    });

    expect(decoded.samples.length).toBe(original.length);
    expect(
      readWavFormatInfo(encodeWavPcm16(original, TEST_SAMPLE_RATE))?.sampleRate,
    ).toBe(TEST_SAMPLE_RATE);
    expect(analysis.durationSeconds).toBeCloseTo(4, 1);
    expect(analysis.beats.length).toBeGreaterThan(2);
  });

  it("uses BeatNet ONNX rhythm on the same click track", () => {
    const samples = createClickTrack();
    const beats: number[] = [];
    const downbeats: number[] = [];
    for (let time = 0; time <= samples.length / TEST_SAMPLE_RATE; time += 0.5) {
      beats.push(time);
      if (beats.length % 4 === 1) {
        downbeats.push(time);
      }
    }
    const rhythm: RhythmEstimate = {
      bpm: 120,
      bpmConfidence: 0.9,
      beats,
      downbeats,
      onsets: beats,
      engine: "beatnet-onnx",
    };
    const analysis = analyzePcm({
      samples,
      sampleRate: TEST_SAMPLE_RATE,
      rhythm,
    });

    expect(rhythm.engine).toBe("beatnet-onnx");
    expect(rhythm.beats.length).toBeGreaterThan(4);
    expect(analysis.engine.rhythm).toBe("beatnet-onnx");
    expect(Math.abs(analysis.bpm - 120)).toBeLessThan(8);
    expect(
      validateBeatEvents(analysis.beats, analysis.durationSeconds),
    ).toEqual([]);
  });

  it("detects contiguous sections with confidence values", () => {
    const analysis = analyzePcm({
      samples: createStructuredTrack(),
      sampleRate: TEST_SAMPLE_RATE,
    });

    expect(
      validateSongSections(analysis.sections, analysis.durationSeconds),
    ).toEqual([]);
    expect(
      analysis.sections.every(
        (section) => section.confidence >= 0 && section.confidence <= 1,
      ),
    ).toBe(true);
  });

  it("labels the high-energy body of a dance track as a drop", () => {
    const analysis = analyzePcm({
      samples: createHardDanceTrack(),
      sampleRate: TEST_SAMPLE_RATE,
    });

    expect(
      validateSongSections(analysis.sections, analysis.durationSeconds),
    ).toEqual([]);
    expect(analysis.sections.some((section) => section.kind === "drop")).toBe(
      true,
    );
    expect(analysis.bpm).toBeGreaterThan(140);
    expect(analysis.bpm).toBeLessThan(160);
    expect(analysis.sections[0]?.kind).toBe("intro");
    expect(
      analysis.sections.filter((section) => section.kind === "intro"),
    ).toHaveLength(1);
    expect(analysis.sections.at(-1)?.kind).toBe("outro");
    const drop = analysis.sections.find((section) => section.kind === "drop");
    expect(drop?.startSeconds ?? 0).toBeGreaterThan(6);
    expect(drop?.startSeconds ?? 99).toBeLessThan(11);
    expect(
      analysis.beats
        .slice(1)
        .every(
          (beat, index) =>
            Math.abs(
              beat.timeSeconds -
                (analysis.beats[index]?.timeSeconds ?? 0) -
                analysis.beatGrid.intervalSeconds,
            ) < 0.02,
        ),
    ).toBe(true);
  });

  it("maps a festival-form track onto intro, drop, and outro", () => {
    const samples = createFestivalFormTrack();
    const analysis = analyzePcm({
      samples,
      sampleRate: TEST_SAMPLE_RATE,
    });

    expect(
      validateSongSections(analysis.sections, analysis.durationSeconds),
    ).toEqual([]);
    expect(analysis.sections[0]?.kind).toBe("intro");
    expect(analysis.sections.at(-1)?.kind).toBe("outro");
    expect(analysis.musicGenre).toBe("edm");
    const snares = analysis.soundEvents.filter(
      (event) => event.soundClass === "snare",
    );
    expect(snares.length).toBeLessThan(analysis.beats.length);
    expect(analysis.bpm).toBeGreaterThan(118);
    expect(analysis.bpm).toBeLessThan(140);
    const drop = analysis.sections.find((section) => section.kind === "drop");
    const buildup = analysis.sections.find(
      (section) => section.kind === "build-up",
    );
    expect(drop).toBeDefined();
    expect(buildup).toBeDefined();
    expect(drop?.startSeconds ?? 0).toBeGreaterThan(20);
    if (drop && buildup) {
      expect(buildup.endSeconds).toBeCloseTo(drop.startSeconds, 0.6);
      expect(buildup.startSeconds).toBeGreaterThan(6);
    }
    expect(drop?.endSeconds ?? 0).toBeLessThan(42);
    const kicks = analysis.soundEvents.filter(
      (event) => event.soundClass === "kick",
    );
    expect(kicks.length).toBeGreaterThan(4);
    expect(
      kicks.filter((kick) =>
        analysis.beats.some(
          (beat) => Math.abs(beat.timeSeconds - kick.timeSeconds) < 0.04,
        ),
      ).length / kicks.length,
    ).toBeGreaterThan(0.7);
  });

  it("reads native MP3 sample rate from a frame header", () => {
    const frame = new Uint8Array(8);
    frame[0] = 0xff;
    frame[1] = 0xfb;
    frame[2] = 0x90;
    frame[3] = 0x00;
    expect(readMp3FormatInfo(frame.buffer)?.sampleRate).toBe(44100);
    expect(readMp3FormatInfo(frame.buffer)?.channelCount).toBe(2);
  });

  it("keeps edited section boundaries contiguous", () => {
    const analysis = analyzePcm({
      samples: createStructuredTrack(),
      sampleRate: TEST_SAMPLE_RATE,
    });
    const first = analysis.sections[0];
    expect(first).toBeDefined();
    if (!first) {
      return;
    }

    const edited = replaceSectionBoundary(
      analysis.sections,
      first.id,
      "end",
      first.endSeconds + 0.4,
      analysis.durationSeconds,
    );
    expect(validateSongSections(edited, analysis.durationSeconds)).toEqual([]);
  });
});
