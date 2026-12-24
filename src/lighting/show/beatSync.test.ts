import { describe, expect, it } from "vitest";
import {
  beatEnvelope,
  lastBeatIndex,
  phrasesForSection,
  sectionFeelForKind,
} from "@/lighting/show/beatSync";
import type { SongSection } from "@/audio/types";

const SECTION: SongSection = {
  id: "sec_test",
  kind: "drop",
  startSeconds: 4,
  endSeconds: 8,
  confidence: 0.8,
  labelSource: "detected",
};

describe("beat sync helpers", () => {
  it("finds the latest beat at or before a time", () => {
    const beats = [0, 0.5, 1, 1.5, 2];
    expect(lastBeatIndex(beats, 1.2)).toBe(2);
    expect(lastBeatIndex(beats, 0)).toBe(0);
    expect(lastBeatIndex(beats, -0.1)).toBe(-1);
  });

  it("decays the beat envelope between hits", () => {
    const beats = [1, 1.5, 2];
    expect(beatEnvelope(beats, 1.01, 120)).toBeGreaterThan(beatEnvelope(beats, 1.3, 120));
  });

  it("slices a section into beat-length phrases", () => {
    const beats = [4, 4.5, 5, 5.5, 6, 6.5, 7, 7.5];
    const phrases = phrasesForSection(SECTION, beats, 4);
    expect(phrases.length).toBe(2);
    expect(phrases[0]?.startSeconds).toBe(4);
    expect(phrases[1]?.startSeconds).toBe(6);
    expect(phrases[1]?.endSeconds).toBe(8);
  });

  it("gives drops a stronger pulse than intros", () => {
    expect(sectionFeelForKind("drop").pulseAmount).toBeGreaterThan(
      sectionFeelForKind("intro").pulseAmount,
    );
  });
});
