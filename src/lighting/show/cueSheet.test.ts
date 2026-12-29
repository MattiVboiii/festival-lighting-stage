import { analyzePcm } from "@/audio/analysis/analyzePcm";
import { createStructuredTrack, TEST_SAMPLE_RATE } from "@/audio/testFixtures";
import { createLightingProject } from "@/core/project/createProject";
import { generateProjectShow } from "@/core/project/showMutations";
import {
  buildFixtureCueSheet,
  exportFixtureCueSheetText,
  fixtureCueSheetFileName,
  formatFixtureCueSheet,
} from "@/lighting/show/cueSheet";
import { DEFAULT_SHOW_SETTINGS } from "@/lighting/show/types";
import { describe, expect, it } from "vitest";

function projectWithShow() {
  const project = createLightingProject("Cue Sheet Test");
  const analysis = analyzePcm({
    samples: createStructuredTrack(),
    sampleRate: TEST_SAMPLE_RATE,
  });
  return generateProjectShow(
    { ...project, analysis },
    { ...DEFAULT_SHOW_SETTINGS, seed: 7 },
  );
}

describe("fixture cue sheet export", () => {
  it("returns null when no show has been generated", () => {
    const project = createLightingProject("Empty Show");
    expect(buildFixtureCueSheet(project)).toBeNull();
    expect(exportFixtureCueSheetText(project)).toBeNull();
  });

  it("lists every programmed effect against the fixtures it drives", () => {
    const project = projectWithShow();
    const show = project.show.generated;
    expect(show).not.toBeNull();
    if (!show) {
      return;
    }

    const sheet = buildFixtureCueSheet(project);
    expect(sheet).not.toBeNull();
    if (!sheet) {
      return;
    }

    const programmed = show.effects.reduce(
      (sum, effect) => sum + effect.fixtureIds.length,
      0,
    );
    expect(sheet.cueCount).toBe(programmed);
    expect(sheet.chronological).toHaveLength(programmed);
    expect(sheet.tracks).toHaveLength(project.fixtures.length);

    for (const effect of show.effects) {
      for (const fixtureId of effect.fixtureIds) {
        const track = sheet.tracks.find(
          (entry) => entry.fixtureId === fixtureId,
        );
        expect(track).toBeDefined();
        expect(
          track?.cues.some(
            (cue) =>
              cue.effectId === effect.id &&
              cue.startSeconds === effect.startSeconds &&
              cue.type === effect.type,
          ),
        ).toBe(true);
      }
    }
  });

  it("formats a readable per-fixture timeline", () => {
    const project = projectWithShow();
    const sheet = buildFixtureCueSheet(project);
    expect(sheet).not.toBeNull();
    if (!sheet) {
      return;
    }

    const text = formatFixtureCueSheet(sheet);
    const firstFixture = project.fixtures[0];
    expect(firstFixture).toBeDefined();
    expect(text).toContain("FIXTURE CUE SHEET");
    expect(text).toContain("=== BY FIXTURE ===");
    expect(text).toContain("=== CHRONOLOGICAL ===");
    if (firstFixture) {
      expect(text).toContain(firstFixture.name);
    }
    expect(sheet.chronological[0]?.action.length).toBeGreaterThan(0);
    expect(fixtureCueSheetFileName("Cue Sheet Test")).toBe(
      "cue-sheet-test-fixture-cue-sheet.txt",
    );
  });
});
