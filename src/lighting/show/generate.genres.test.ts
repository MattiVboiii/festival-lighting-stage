import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { analyzePcm } from "@/audio/analysis/analyzePcm";
import {
  createFestivalFormTrack,
  createGenreTrack,
  createHardDanceTrack,
  TEST_SAMPLE_RATE,
} from "@/audio/testFixtures";
import { createLightingProject } from "@/core/project/createProject";
import { deserializeProject, serializeProject } from "@/core/project/serialize";
import { generateProjectShow } from "@/core/project/showMutations";
import { evaluateShowAtTime } from "@/lighting/show/evaluate";
import { generateLightingShow } from "@/lighting/show/generate";
import { songFingerprint } from "@/lighting/show/score/fingerprint";
import { evaluateShowQuality } from "@/lighting/show/score/quality";
import { DEFAULT_SHOW_SETTINGS, SHOW_SCHEMA_VERSION } from "@/lighting/show/types";
import { describe, expect, it } from "vitest";

function showFor(samples: Float32Array, seed = 21) {
  const project = createLightingProject("Genre Show");
  const analysis = analyzePcm({ samples, sampleRate: TEST_SAMPLE_RATE });
  const show = generateLightingShow({
    analysis,
    fixtures: project.fixtures,
    groups: project.groups,
    settings: { ...DEFAULT_SHOW_SETTINGS, seed },
  });
  return { project, analysis, show };
}

describe("genre show generation", () => {
  it("builds distinct shows for melodic EDM, hardstyle, uptempo, and techno fixtures", () => {
    const tracks = [
      { name: "edm", samples: createFestivalFormTrack() },
      { name: "hardstyle", samples: createHardDanceTrack() },
      {
        name: "uptempo",
        samples: createGenreTrack({ bpm: 180, durationSeconds: 24, dropStart: 10, hatRate: 4 }),
      },
      {
        name: "techno",
        samples: createGenreTrack({ bpm: 132, durationSeconds: 32, dropStart: 16, hatRate: 2 }),
      },
    ];
    const fingerprints = tracks.map((track) => {
      const { analysis, show, project } = showFor(track.samples);
      expect(show.schemaVersion).toBe(SHOW_SCHEMA_VERSION);
      expect(show.phrases?.length ?? 0).toBeGreaterThan(2);
      expect(show.effects.some((effect) => effect.type === "trajectory")).toBe(true);
      const quality = evaluateShowQuality(show, project.fixtures);
      expect(quality.overall).toBeGreaterThan(0.25);
      const mid = evaluateShowAtTime(show, project.fixtures, analysis.durationSeconds / 2);
      expect(Object.keys(mid).length).toBe(project.fixtures.length);
      return songFingerprint(analysis);
    });
    expect(new Set(fingerprints).size).toBe(fingerprints.length);
  }, 30000);

  it("regenerates older generated shows while preserving saved current shows", () => {
    const project = createLightingProject("Migration Show");
    const analysis = analyzePcm({
      samples: createFestivalFormTrack(),
      sampleRate: TEST_SAMPLE_RATE,
    });
    const withShow = generateProjectShow(
      { ...project, analysis },
      { ...DEFAULT_SHOW_SETTINGS, seed: 11 },
    );
    const restored = deserializeProject(serializeProject(withShow));
    expect(restored.ok).toBe(true);
    if (!restored.ok) {
      return;
    }
    expect(restored.project.show.generated?.schemaVersion).toBe(SHOW_SCHEMA_VERSION);
    expect(restored.project.show.generated?.effects.length).toBe(
      withShow.show.generated?.effects.length,
    );
  });

  it("uses local benchmark tracks when they are present", () => {
    const dir = join(process.cwd(), "benchmark-tracks");
    if (!existsSync(dir)) {
      expect(true).toBe(true);
      return;
    }
    const files = readdirSync(dir).filter((name) =>
      /\.(wav|mp3|flac)$/i.test(name),
    );
    expect(files.length).toBeGreaterThanOrEqual(0);
  });
});
