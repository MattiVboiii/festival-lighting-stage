import { sectionAtTime } from "@/audio/analysis/sections";
import { formatDuration } from "@/audio/formats";
import type { SongSection } from "@/audio/types";
import { clamp01, type Rgb } from "@/core/math";
import type { LightingProject } from "@/core/project/types";
import { fixtureTypeLabel } from "@/lighting/profiles";
import { lookFromPhase } from "@/lighting/show/positions";
import type {
  GeneratedLightingShow,
  LightingEffect,
  LightingEffectType,
} from "@/lighting/show/types";
import type { Fixture, FixtureGroup, FixtureType } from "@/lighting/types";

export interface FixtureCue {
  effectId: string;
  effectName: string;
  type: LightingEffectType;
  startSeconds: number;
  endSeconds: number;
  durationSeconds: number;
  sectionKind: string;
  fixtureId: string;
  fixtureName: string;
  fixtureType: FixtureType | "unknown";
  groupName: string;
  role: string;
  fixtureIndex: number;
  fixtureCount: number;
  action: string;
  intensity: number;
  color: string;
  secondaryColor: string;
  speed: number;
  direction: number;
  amplitude: number;
  spread: string;
  transition: string;
  beatWidth: number | null;
  fadeInSeconds: number;
  fadeOutSeconds: number;
}

export interface FixtureCueTrack {
  fixtureId: string;
  fixtureName: string;
  fixtureType: FixtureType | "unknown";
  groupName: string;
  role: string;
  cues: FixtureCue[];
}

export interface FixtureCueSheet {
  projectName: string;
  showName: string;
  songName: string | null;
  seed: number;
  bpm: number | null;
  durationSeconds: number;
  generatedAt: string;
  fixtureCount: number;
  cueCount: number;
  tracks: FixtureCueTrack[];
  chronological: FixtureCue[];
}

function rgbToHex(color: Rgb): string {
  const channel = (value: number) =>
    Math.round(clamp01(value) * 255)
      .toString(16)
      .padStart(2, "0");
  return `#${channel(color.r)}${channel(color.g)}${channel(color.b)}`.toUpperCase();
}

function orderedFixtures(
  fixtures: readonly Fixture[],
  fixtureIds: readonly string[],
): Fixture[] {
  const selected = new Set(fixtureIds);
  return fixtures
    .filter((fixture) => selected.has(fixture.id))
    .sort((a, b) => a.position.x - b.position.x || a.position.z - b.position.z);
}

function sectionKindAt(
  timeSeconds: number,
  sections: readonly SongSection[] | undefined,
  show: GeneratedLightingShow,
): string {
  if (sections && sections.length > 0) {
    return sectionAtTime([...sections], timeSeconds)?.kind ?? "unknown";
  }
  const feel = show.sectionFeels?.find(
    (entry) =>
      timeSeconds >= entry.startSeconds && timeSeconds < entry.endSeconds,
  );
  return feel?.kind ?? show.sectionFeels?.at(-1)?.kind ?? "unknown";
}

function assignmentForFixture(
  show: GeneratedLightingShow,
  fixtureId: string,
): { groupName: string; role: string } {
  const assignment = show.fixtureGroups.find((entry) =>
    entry.fixtureIds.includes(fixtureId),
  );
  return {
    groupName: assignment?.groupName ?? "Ungrouped",
    role: assignment?.role ?? "other",
  };
}

function groupNameForFixture(
  fixture: Fixture | undefined,
  groups: readonly FixtureGroup[],
  fallback: string,
): string {
  if (!fixture?.groupId) {
    return fallback;
  }
  return groups.find((group) => group.id === fixture.groupId)?.name ?? fallback;
}

function actionForFixture(
  effect: LightingEffect,
  fixtureIndex: number,
  fixtureCount: number,
): string {
  switch (effect.type) {
    case "blackout":
      return "Blackout";
    case "position":
      return `Hold ${lookFromPhase(effect.phase)} look`;
    case "circle":
      return "Circle pan and tilt";
    case "sweep":
      return "Pan sweep";
    case "fan":
      return "Fan out";
    case "wave":
      return "Pan and tilt wave";
    case "tilt-wave":
      return "Tilt wave";
    case "chase":
      return `Chase step ${fixtureIndex + 1} of ${fixtureCount}`;
    case "color-chase":
      return `Color chase step ${fixtureIndex + 1} of ${fixtureCount}`;
    case "alternating":
      return fixtureIndex % 2 === 0
        ? "Alternating flash (even)"
        : "Alternating flash (odd)";
    case "random":
      return "Seeded spatial aim";
    case "trajectory":
      return effect.trajectory
        ? `${effect.trajectory.kind} ${effect.trajectory.spatialMode}`
        : "Trajectory";
    case "strobe-burst":
      return "Strobe burst";
    case "pulse":
      return "Intensity pulse";
    case "impact":
      return "Impact hit";
    case "blinder-hit":
      return "Warm white blinder hit";
    case "wash":
      return "Wash";
    default:
      return effect.type;
  }
}

const MOVING_EFFECTS = new Set<LightingEffectType>([
  "circle",
  "sweep",
  "wave",
  "tilt-wave",
  "chase",
  "color-chase",
  "alternating",
  "trajectory",
  "random",
]);

const COLORED_EFFECTS = new Set<LightingEffectType>([
  "position",
  "circle",
  "sweep",
  "fan",
  "wave",
  "tilt-wave",
  "chase",
  "color-chase",
  "alternating",
  "random",
  "pulse",
  "impact",
  "wash",
]);

function describeCue(cue: FixtureCue): string {
  if (cue.type === "blackout") {
    return cue.action;
  }
  const extras = [
    COLORED_EFFECTS.has(cue.type) ? cue.color : null,
    cue.type === "color-chase" ||
    cue.type === "alternating" ||
    cue.type === "wash"
      ? `alt ${cue.secondaryColor}`
      : null,
    `intensity ${cue.intensity.toFixed(2)}`,
    MOVING_EFFECTS.has(cue.type) ? `speed ${cue.speed.toFixed(2)}` : null,
    MOVING_EFFECTS.has(cue.type) && cue.spread !== "linear"
      ? `spread ${cue.spread}`
      : null,
    MOVING_EFFECTS.has(cue.type) && cue.transition !== "sine"
      ? `transition ${cue.transition}`
      : null,
    MOVING_EFFECTS.has(cue.type) && cue.beatWidth != null
      ? `width ${cue.beatWidth} beats`
      : null,
    MOVING_EFFECTS.has(cue.type) && cue.direction < 0 ? "reverse" : null,
    MOVING_EFFECTS.has(cue.type) && cue.amplitude !== 1
      ? `amplitude ${cue.amplitude.toFixed(2)}`
      : null,
    cue.effectName !== cue.type ? cue.effectName : null,
  ].filter((part): part is string => Boolean(part));
  return `${cue.action}  ·  ${extras.join("  ·  ")}`;
}

function collectFixtureIds(
  fixtures: readonly Fixture[],
  show: GeneratedLightingShow,
): string[] {
  const ids = new Set(fixtures.map((fixture) => fixture.id));
  for (const effect of show.effects) {
    for (const fixtureId of effect.fixtureIds) {
      ids.add(fixtureId);
    }
  }
  return [...ids];
}

export function buildFixtureCueSheet(
  project: LightingProject,
): FixtureCueSheet | null {
  const show = project.show.generated;
  if (!show) {
    return null;
  }

  const fixturesById = new Map(
    project.fixtures.map((fixture) => [fixture.id, fixture]),
  );
  const sections = project.analysis?.sections;
  const tracksById = new Map<string, FixtureCueTrack>();

  for (const fixtureId of collectFixtureIds(project.fixtures, show)) {
    const fixture = fixturesById.get(fixtureId);
    const assignment = assignmentForFixture(show, fixtureId);
    tracksById.set(fixtureId, {
      fixtureId,
      fixtureName: fixture?.name ?? fixtureId,
      fixtureType: fixture?.type ?? "unknown",
      groupName: groupNameForFixture(
        fixture,
        project.groups,
        assignment.groupName,
      ),
      role: assignment.role,
      cues: [],
    });
  }

  const chronological: FixtureCue[] = [];
  const effects = [...show.effects].sort(
    (a, b) => a.startSeconds - b.startSeconds || a.id.localeCompare(b.id),
  );

  for (const effect of effects) {
    const ordered = orderedFixtures(project.fixtures, effect.fixtureIds);
    const orderedIds = [
      ...ordered.map((fixture) => fixture.id),
      ...effect.fixtureIds.filter(
        (fixtureId) => !ordered.some((fixture) => fixture.id === fixtureId),
      ),
    ];
    const fixtureCount = Math.max(1, orderedIds.length);

    orderedIds.forEach((fixtureId, fixtureIndex) => {
      const track = tracksById.get(fixtureId);
      if (!track) {
        return;
      }
      const cue: FixtureCue = {
        effectId: effect.id,
        effectName: effect.name,
        type: effect.type,
        startSeconds: effect.startSeconds,
        endSeconds: effect.startSeconds + effect.durationSeconds,
        durationSeconds: effect.durationSeconds,
        sectionKind: sectionKindAt(effect.startSeconds, sections, show),
        fixtureId,
        fixtureName: track.fixtureName,
        fixtureType: track.fixtureType,
        groupName: track.groupName,
        role: track.role,
        fixtureIndex,
        fixtureCount,
        action: actionForFixture(effect, fixtureIndex, fixtureCount),
        intensity: effect.intensity,
        color: rgbToHex(effect.color),
        secondaryColor: rgbToHex(effect.secondaryColor),
        speed: effect.speed,
        direction: effect.direction,
        amplitude: effect.amplitude,
        spread: effect.spread ?? "linear",
        transition: effect.transition ?? "sine",
        beatWidth: effect.beatWidth ?? null,
        fadeInSeconds: effect.fadeInSeconds,
        fadeOutSeconds: effect.fadeOutSeconds,
      };
      track.cues.push(cue);
      chronological.push(cue);
    });
  }

  const tracks = [...tracksById.values()].sort((a, b) => {
    const group = a.groupName.localeCompare(b.groupName);
    if (group !== 0) {
      return group;
    }
    const fixtureA = fixturesById.get(a.fixtureId);
    const fixtureB = fixturesById.get(b.fixtureId);
    return (
      (fixtureA?.position.x ?? 0) - (fixtureB?.position.x ?? 0) ||
      a.fixtureName.localeCompare(b.fixtureName)
    );
  });

  return {
    projectName: project.name,
    showName: project.show.name,
    songName: project.audio?.fileName ?? null,
    seed: show.seed,
    bpm: show.bpm ?? project.analysis?.bpm ?? null,
    durationSeconds: show.durationSeconds,
    generatedAt: show.generatedAt,
    fixtureCount: tracks.length,
    cueCount: chronological.length,
    tracks,
    chronological,
  };
}

function fixtureTypeName(type: FixtureType | "unknown"): string {
  return type === "unknown" ? "Unknown fixture" : fixtureTypeLabel(type);
}

function formatCueLine(cue: FixtureCue): string {
  const start = formatDuration(cue.startSeconds);
  const end = formatDuration(cue.endSeconds);
  const section = cue.sectionKind.padEnd(10, " ");
  return `  ${start} – ${end}  ${section}  ${describeCue(cue)}`;
}

export function formatFixtureCueSheet(sheet: FixtureCueSheet): string {
  const lines: string[] = [
    "FESTIVAL LIGHTING STUDIO — FIXTURE CUE SHEET",
    `Project: ${sheet.projectName}`,
    `Show: ${sheet.showName}`,
    `Song: ${sheet.songName ?? "None"}`,
    `Seed: ${sheet.seed}`,
    `BPM: ${sheet.bpm != null ? sheet.bpm.toFixed(1) : "—"}`,
    `Duration: ${formatDuration(sheet.durationSeconds)}`,
    `Generated: ${sheet.generatedAt}`,
    `Fixtures: ${sheet.fixtureCount}`,
    `Fixture cues: ${sheet.cueCount}`,
    "",
    "Playback also follows beat pulse, energy, kicks, hats, and vocals on top of these programmed cues.",
    "",
    "=== BY FIXTURE ===",
    "",
  ];

  for (const track of sheet.tracks) {
    lines.push(
      `${track.fixtureName}  (${fixtureTypeName(track.fixtureType)} · ${track.groupName} · ${track.role})`,
    );
    if (track.cues.length === 0) {
      lines.push("  No programmed cues.");
    } else {
      for (const cue of track.cues) {
        lines.push(formatCueLine(cue));
      }
    }
    lines.push("");
  }

  lines.push("=== CHRONOLOGICAL ===", "");
  for (const cue of sheet.chronological) {
    lines.push(
      `${formatDuration(cue.startSeconds)}  ${cue.fixtureName}  ${cue.sectionKind}  ${describeCue(cue)}`,
    );
  }
  lines.push("");
  return lines.join("\n");
}

export function exportFixtureCueSheetText(
  project: LightingProject,
): string | null {
  const sheet = buildFixtureCueSheet(project);
  return sheet ? formatFixtureCueSheet(sheet) : null;
}

export function fixtureCueSheetFileName(projectName: string): string {
  const slug =
    projectName
      .trim()
      .toLowerCase()
      .replace(/[^\w]+/g, "-")
      .replace(/-+/g, "-")
      .replace(/^-|-$/g, "") || "show";
  return `${slug}-fixture-cue-sheet.txt`;
}
