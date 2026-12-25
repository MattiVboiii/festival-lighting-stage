import { clamp01 } from "@/core/math";
import {
  beatEnvelope,
  lastBeatIndex,
  sampleShowCurve,
  sectionFeelAt,
} from "@/lighting/show/beatSync";
import type { GeneratedLightingShow } from "@/lighting/show/types";
import type { Fixture, FixtureState } from "@/lighting/types";

function nearestEventStrength(
  times: readonly number[] | undefined,
  timeSeconds: number,
  decay: number,
): number {
  if (!times || times.length === 0) {
    return 0;
  }
  const index = lastBeatIndex(times, timeSeconds);
  if (index < 0) {
    return 0;
  }
  const eventTime = times[index] ?? 0;
  return Math.exp(-(timeSeconds - eventTime) * decay);
}

function vocalAmount(
  regions: GeneratedLightingShow["vocalRegions"],
  timeSeconds: number,
): number {
  if (!regions) {
    return 0;
  }
  const region = regions.find(
    (entry) =>
      timeSeconds >= entry.startSeconds && timeSeconds < entry.endSeconds,
  );
  return region ? clamp01(0.45 + region.confidence * 0.55) : 0;
}

function sectionProgress(
  show: GeneratedLightingShow,
  timeSeconds: number,
): { kind: string; progress: number } {
  const feel = sectionFeelAt(show.sectionFeels, timeSeconds);
  if (!feel) {
    return { kind: "unknown", progress: 0 };
  }
  const duration = Math.max(0.001, feel.endSeconds - feel.startSeconds);
  return {
    kind: feel.kind,
    progress: clamp01((timeSeconds - feel.startSeconds) / duration),
  };
}

function mixTowardWhite(
  color: FixtureState["color"],
  amount: number,
): FixtureState["color"] {
  return {
    r: clamp01(color.r + (1 - color.r) * amount),
    g: clamp01(color.g + (1 - color.g) * amount),
    b: clamp01(color.b + (1 - color.b) * amount),
  };
}

export function applyMusicalPerformance(
  states: Record<string, FixtureState>,
  fixtures: readonly Fixture[],
  show: GeneratedLightingShow,
  timeSeconds: number,
  drivenIds: ReadonlySet<string>,
): void {
  const beatTimes = show.beatTimes ?? [];
  const feel = sectionFeelAt(show.sectionFeels, timeSeconds);
  const pulseAmount = feel?.pulseAmount ?? 0.5;
  const energyFollow = feel?.energyFollow ?? 0.45;
  const bpm = show.bpm && show.bpm > 0 ? show.bpm : 120;
  const pulse =
    beatTimes.length > 0 ? beatEnvelope(beatTimes, timeSeconds, bpm) : 0;
  const energy = sampleShowCurve(show.energy, timeSeconds);
  const low = sampleShowCurve(show.lowEnergy, timeSeconds);
  const kick = nearestEventStrength(show.kickTimes, timeSeconds, 14);
  const hat = nearestEventStrength(show.hatTimes, timeSeconds, 22);
  const vocal = vocalAmount(show.vocalRegions, timeSeconds);
  const section = sectionProgress(show, timeSeconds);
  const dropDrive =
    section.kind === "drop" || section.kind === "fake-drop" ? 1 : 0;
  const buildupDrive = section.kind === "build-up" ? 1 : 0;
  const quietDrive =
    section.kind === "intro" ||
    section.kind === "outro" ||
    section.kind === "break" ||
    section.kind === "melodic"
      ? 1
      : 0;
  const mover = (fixtureType: Fixture["type"]) =>
    fixtureType === "moving-head-beam" ||
    fixtureType === "moving-head-spot" ||
    fixtureType === "moving-head-wash" ||
    fixtureType === "laser";

  for (const fixture of fixtures) {
    const state = states[fixture.id];
    if (!state || !drivenIds.has(fixture.id)) {
      continue;
    }

    const typePulse =
      fixture.type === "led-bar" || fixture.type === "led-strip"
        ? pulseAmount
        : fixture.type === "strobe" || fixture.type === "blinder"
          ? pulseAmount * 0.5
          : mover(fixture.type) && dropDrive
            ? pulseAmount * 0.62
            : mover(fixture.type) && buildupDrive
              ? pulseAmount * (0.5 + section.progress * 0.4)
              : mover(fixture.type) &&
                  (section.kind === "verse" || section.kind === "groove")
                ? pulseAmount * 0.4
                : mover(fixture.type) && quietDrive
                  ? pulseAmount * 0.46
                  : 0;
    const beatFloor = dropDrive || buildupDrive ? 0.7 : quietDrive ? 0.28 : 0.18;
    const beatMod =
      1 - typePulse + typePulse * (beatFloor + (1 - beatFloor) * pulse);
    const follow = dropDrive
      ? energyFollow * 0.32
      : buildupDrive
        ? energyFollow * 0.5
        : energyFollow;
    const energyMod =
      1 - follow * 0.42 + follow * 0.42 * (0.35 + energy * 0.65);
    const kickBoost =
      fixture.type === "blinder" ||
      fixture.type === "moving-head-beam" ||
      fixture.type === "laser"
        ? 1 +
          kick *
            (0.48 + dropDrive * 0.72 + buildupDrive * 0.28 + quietDrive * 0.18)
        : fixture.type === "moving-head-spot" ||
            fixture.type === "moving-head-wash"
          ? 1 + kick * (0.22 + dropDrive * 0.38 + vocal * 0.16)
          : 1 + kick * (0.28 + dropDrive * 0.4 + buildupDrive * 0.16);
    const vocalBoost =
      vocal > 0 &&
      (fixture.type === "led-bar" ||
        fixture.type === "led-strip" ||
        fixture.type === "moving-head-spot" ||
        fixture.type === "moving-head-wash")
        ? 1 + vocal * 0.34
        : vocal > 0 &&
            (fixture.type === "moving-head-beam" || fixture.type === "laser")
          ? 1 - vocal * 0.32
          : 1;
    const hatBoost =
      fixture.type === "led-bar" || fixture.type === "strobe"
        ? 1 + hat * 0.22
        : 1;

    if (state.dimmer > 0.015) {
      state.dimmer = clamp01(
        state.dimmer * beatMod * energyMod * kickBoost * vocalBoost * hatBoost,
      );
    }

    if (fixture.type === "moving-head-wash") {
      state.dimmer = clamp01(state.dimmer * (0.92 + low * 0.12));
    }

    if (kick > 0.18 && state.dimmer > 0.02) {
      const punch =
        fixture.type === "moving-head-beam" || fixture.type === "laser"
          ? kick * (0.22 + dropDrive * 0.28)
          : fixture.type === "led-bar" || fixture.type === "led-strip"
            ? kick * 0.3
            : kick * 0.12;
      state.color = mixTowardWhite(state.color, punch);
    }

    if (
      vocal > 0.35 &&
      (fixture.type === "led-bar" ||
        fixture.type === "led-strip" ||
        fixture.type === "moving-head-spot" ||
        fixture.type === "moving-head-wash")
    ) {
      state.color = {
        r: clamp01(state.color.r * 0.62 + 0.38),
        g: clamp01(state.color.g * 0.7 + 0.16),
        b: clamp01(state.color.b * 0.62 + 0.28),
      };
    }
  }
}
