import type { AudioAnalysis, SongSection } from "@/audio/types";
import { clamp01 } from "@/core/math";
import { assignShowFixtureGroups } from "@/lighting/show/assignGroups";
import {
  averageShowCurve,
  cyclesPerSecond,
  lookBeatCount,
  nearestBeatTime,
  phraseBeatCount,
  phrasesForSection,
} from "@/lighting/show/beatSync";
import {
  groupIds,
  ids,
  makeEffect,
  sectionColors,
} from "@/lighting/show/factory";
import { inferShowGenre, paletteForGenre } from "@/lighting/show/genre";
import { phaseForLook, type PositionLook } from "@/lighting/show/positions";
import type {
  LightingEffect,
  ShowGenerationSettings,
} from "@/lighting/show/types";

const POSITION_FADE_SECONDS = 2;
const MOVER_ROLES = ["rear-beams", "front-moving-heads", "lasers"] as const;

function baseIntensity(kind: SongSection["kind"]): number {
  switch (kind) {
    case "intro":
      return 0.42;
    case "outro":
      return 0.34;
    case "break":
    case "melodic":
      return 0.5;
    case "build-up":
      return 0.86;
    case "drop":
      return 1;
    case "fake-drop":
      return 0.7;
    default:
      return 0.58;
  }
}

function looksFor(kind: SongSection["kind"]): PositionLook[] {
  switch (kind) {
    case "intro":
      return ["aerial", "fan"];
    case "outro":
      return ["aerial", "audience"];
    case "break":
    case "melodic":
      return ["audience", "center", "floor"];
    case "build-up":
      return ["fan", "aerial"];
    case "drop":
      return ["fan", "cross", "aerial", "audience"];
    case "fake-drop":
      return ["fan", "center"];
    default:
      return ["fan", "audience", "cross", "center"];
  }
}

function washLookFor(kind: SongSection["kind"]): PositionLook {
  switch (kind) {
    case "intro":
    case "outro":
      return "audience";
    case "break":
    case "melodic":
      return "floor";
    case "drop":
    case "fake-drop":
      return "fan";
    default:
      return "audience";
  }
}

function chooseLook(
  kind: SongSection["kind"],
  lookIndex: number,
): PositionLook {
  const looks = looksFor(kind);
  return looks[lookIndex % looks.length] ?? looks[0] ?? "fan";
}

export function programSectionLooks(
  section: SongSection,
  analysis: AudioAnalysis,
  assignments: ReturnType<typeof assignShowFixtureGroups>,
  rng: () => number,
  settings: ShowGenerationSettings,
  beatTimes: number[],
): LightingEffect[] {
  const effects: LightingEffect[] = [];
  const duration = Math.max(0.05, section.endSeconds - section.startSeconds);
  const movers = ids(assignments, [...MOVER_ROLES]);
  const washes = ids(assignments, ["wash"]);
  const bars = ids(assignments, ["led-bars", "led-strips"]);
  const blinders = ids(assignments, ["blinders"]);
  const strobes = ids(assignments, ["strobes"]);
  const bpm = analysis.bpm > 0 ? analysis.bpm : 120;
  const energyCurve =
    analysis.dynamicIntensity.values.length > 0
      ? analysis.dynamicIntensity
      : analysis.rmsEnergy;
  const showGenre = inferShowGenre(analysis);
  const dropIndex = analysis.sections
    .filter((entry) => entry.kind === "drop")
    .findIndex(
      (entry) =>
        section.startSeconds >= entry.startSeconds - 0.05 &&
        section.startSeconds < entry.endSeconds,
    );
  const palette = paletteForGenre(
    showGenre,
    Math.floor(settings.seed + dropIndex * 11 + section.startSeconds),
  );
  const paletteColors = sectionColors(palette);
  const phrases = phrasesForSection(
    section,
    beatTimes,
    phraseBeatCount(section.kind),
  );
  const looks = phrasesForSection(
    section,
    beatTimes,
    lookBeatCount(section.kind),
  );
  const push = (effect: LightingEffect | null) => {
    if (effect) {
      effects.push(effect);
    }
  };

  if (section.kind === "fake-drop") {
    const hitAt = nearestBeatTime(
      beatTimes,
      section.startSeconds + 0.05,
      section.startSeconds,
      section.endSeconds,
    );
    push(
      makeEffect(
        rng,
        "blackout",
        section.startSeconds,
        Math.min(0.18, duration * 0.25),
        [...movers, ...washes, ...bars, ...blinders, ...strobes],
        [],
        settings,
        {
          intensity: 1,
          fadeInSeconds: 0.01,
          fadeOutSeconds: 0.01,
        },
      ),
    );
    push(
      makeEffect(
        rng,
        "impact",
        hitAt,
        0.35,
        [...movers, ...blinders],
        groupIds(assignments, ["rear-beams", "blinders"]),
        settings,
        {
          intensity: 1,
        },
      ),
    );
  }

  looks.forEach((look) => {
    const length = Math.max(0.05, look.endSeconds - look.startSeconds);
    const nextStart = looks[look.index + 1]?.startSeconds ?? section.endSeconds;
    const fade =
      look.index === 0
        ? section.kind === "intro" || section.kind === "outro"
          ? 1.2
          : section.kind === "drop" || section.kind === "fake-drop"
            ? 0.12
            : section.kind === "build-up"
              ? 0.45
              : 0.9
        : POSITION_FADE_SECONDS;
    const overlap = look.index === looks.length - 1 ? 0 : POSITION_FADE_SECONDS;
    const moverLook = chooseLook(section.kind, look.index);
    const washLook = washLookFor(section.kind);
    const colors = sectionColors(palette);
    const energy = averageShowCurve(
      energyCurve,
      look.startSeconds,
      look.endSeconds,
    );
    const lookProgress =
      duration <= 0
        ? 0
        : clamp01((look.startSeconds - section.startSeconds) / duration);
    const intensity =
      section.kind === "drop" || section.kind === "fake-drop"
        ? clamp01(0.96 + energy * 0.04)
        : section.kind === "build-up"
          ? clamp01(0.7 + lookProgress * 0.28)
          : clamp01(baseIntensity(section.kind) * (0.58 + energy * 0.5));

    push(
      makeEffect(
        rng,
        "position",
        look.startSeconds,
        Math.max(length, nextStart - look.startSeconds + overlap),
        movers,
        groupIds(assignments, [...MOVER_ROLES]),
        settings,
        {
          name: `position ${moverLook}`,
          intensity,
          phase: phaseForLook(moverLook),
          color: colors.color,
          secondaryColor: colors.secondary,
          fadeInSeconds: fade,
          fadeOutSeconds:
            look.index === looks.length - 1
              ? section.kind === "outro"
                ? 1.4
                : section.kind === "drop" ||
                    section.kind === "build-up" ||
                    section.kind === "fake-drop"
                  ? 0.12
                  : 0.8
              : POSITION_FADE_SECONDS,
        },
      ),
    );
    push(
      makeEffect(
        rng,
        "position",
        look.startSeconds,
        Math.max(length, nextStart - look.startSeconds + overlap),
        washes,
        groupIds(assignments, ["wash"]),
        settings,
        {
          name: `position ${washLook}`,
          intensity: intensity * 0.88,
          phase: phaseForLook(washLook),
          color: colors.secondary,
          secondaryColor: colors.color,
          fadeInSeconds: fade,
          fadeOutSeconds:
            look.index === looks.length - 1
              ? section.kind === "outro"
                ? 1.4
                : section.kind === "drop" ||
                    section.kind === "build-up" ||
                    section.kind === "fake-drop"
                  ? 0.12
                  : 0.8
              : POSITION_FADE_SECONDS,
        },
      ),
    );
  });

  phrases.forEach((phrase) => {
    const length = Math.max(0.05, phrase.endSeconds - phrase.startSeconds);
    const energy = averageShowCurve(
      energyCurve,
      phrase.startSeconds,
      phrase.endSeconds,
    );
    const low = averageShowCurve(
      analysis.lowFrequencyEnergy,
      phrase.startSeconds,
      phrase.endSeconds,
    );
    const rise =
      section.kind === "build-up"
        ? clamp01((phrase.startSeconds - section.startSeconds) / duration)
        : 0;
    const intensity =
      section.kind === "drop" || section.kind === "fake-drop"
        ? 1
        : section.kind === "build-up"
          ? clamp01(0.72 + rise * 0.28)
          : clamp01(
              baseIntensity(section.kind) * (0.58 + energy * 0.5) + rise * 0.38,
            );
    const colors = sectionColors(palette);
    const start = phrase.startSeconds;
    const fadeIn =
      phrase.index === 0 &&
      (section.kind === "intro" || section.kind === "outro")
        ? 0.7
        : 0.08;
    const fadeOut =
      section.kind === "outro" && phrase.index === phrases.length - 1
        ? 1.2
        : 0.1;

    if (section.kind === "intro" || section.kind === "outro") {
      push(
        makeEffect(
          rng,
          "wash",
          start,
          length,
          washes,
          groupIds(assignments, ["wash"]),
          settings,
          {
            intensity: intensity * 0.9,
            speed: cyclesPerSecond(bpm, 16),
            color: colors.color,
            secondaryColor: colors.secondary,
            fadeInSeconds: fadeIn,
            fadeOutSeconds: fadeOut,
          },
        ),
      );
      if (energy > 0.42) {
        push(
          makeEffect(
            rng,
            "color-chase",
            start,
            length,
            bars,
            groupIds(assignments, ["led-bars"]),
            settings,
            {
              intensity: intensity * 0.7,
              speed: cyclesPerSecond(bpm, 4),
              color: colors.color,
              secondaryColor: colors.secondary,
            },
          ),
        );
      }
      return;
    }

    if (section.kind === "groove") {
      push(
        makeEffect(
          rng,
          "color-chase",
          start,
          length,
          bars,
          groupIds(assignments, ["led-bars"]),
          settings,
          {
            intensity: intensity * 0.88,
            speed: cyclesPerSecond(bpm, 4),
            color: colors.color,
            secondaryColor: colors.secondary,
          },
        ),
      );
      push(
        makeEffect(
          rng,
          "sweep",
          start,
          length,
          movers,
          groupIds(assignments, ["rear-beams", "front-moving-heads"]),
          settings,
          {
            intensity: intensity * 0.82,
            speed: cyclesPerSecond(bpm, 8),
            color: colors.color,
            secondaryColor: colors.secondary,
          },
        ),
      );
      return;
    }

    if (
      section.kind === "break" ||
      section.kind === "melodic" ||
      section.kind === "verse"
    ) {
      push(
        makeEffect(
          rng,
          "wash",
          start,
          length,
          washes,
          groupIds(assignments, ["wash"]),
          settings,
          {
            intensity: intensity * 0.82,
            speed: cyclesPerSecond(bpm, 16),
            color: colors.color,
            secondaryColor: colors.secondary,
          },
        ),
      );
      push(
        makeEffect(
          rng,
          "position",
          start,
          length,
          movers,
          groupIds(assignments, [...MOVER_ROLES]),
          settings,
          {
            name: "position audience",
            intensity: intensity * 0.62,
            phase: phaseForLook("audience"),
            color: colors.secondary,
            secondaryColor: colors.color,
            fadeInSeconds: 1.4,
            fadeOutSeconds: 1.4,
          },
        ),
      );
      if (phrase.index % 2 === 0) {
        push(
          makeEffect(
            rng,
            "color-chase",
            start,
            length,
            bars,
            groupIds(assignments, ["led-bars"]),
            settings,
            {
              intensity: intensity * 0.55,
              speed: cyclesPerSecond(bpm, 8),
              color: colors.color,
              secondaryColor: colors.secondary,
            },
          ),
        );
      }
      return;
    }

    if (section.kind === "build-up") {
      const sweepSpeed = cyclesPerSecond(bpm, Math.max(8, 16 - rise * 8));
      push(
        makeEffect(
          rng,
          rise >= 0.55 ? "alternating" : "sweep",
          start,
          length,
          movers,
          groupIds(assignments, ["rear-beams", "front-moving-heads", "lasers"]),
          settings,
          {
            intensity,
            speed: sweepSpeed,
            color: colors.color,
            secondaryColor: colors.secondary,
            fadeInSeconds: 0.1,
            fadeOutSeconds: 0.12,
          },
        ),
      );
      if (rise >= 0.4) {
        push(
          makeEffect(
            rng,
            "alternating",
            start,
            length,
            movers,
            groupIds(assignments, ["rear-beams", "front-moving-heads"]),
            settings,
            {
              intensity: clamp01(0.78 + rise * 0.22),
              color: colors.color,
              secondaryColor: colors.secondary,
            },
          ),
        );
      }
      push(
        makeEffect(
          rng,
          "color-chase",
          start,
          length,
          bars,
          groupIds(assignments, ["led-bars"]),
          settings,
          {
            intensity: clamp01(0.62 + rise * 0.38),
            speed: cyclesPerSecond(bpm, Math.max(1, 4 - rise * 3)),
            color: colors.color,
            secondaryColor: colors.secondary,
          },
        ),
      );
      push(
        makeEffect(
          rng,
          "wash",
          start,
          length,
          washes,
          groupIds(assignments, ["wash"]),
          settings,
          {
            intensity: clamp01(0.68 + rise * 0.3),
            color: colors.color,
            secondaryColor: colors.secondary,
          },
        ),
      );
      if (rise >= 0.5) {
        const tensionStart = Math.max(
          start,
          section.startSeconds +
            (section.endSeconds - section.startSeconds) * 0.55,
        );
        const tensionLength = Math.max(0.05, section.endSeconds - tensionStart);
        push(
          makeEffect(
            rng,
            "strobe-burst",
            tensionStart,
            tensionLength,
            strobes,
            groupIds(assignments, ["strobes"]),
            settings,
            {
              intensity: 0.38 + rise * 0.55,
              speed: cyclesPerSecond(bpm, 0.5) * (1 + rise * 1.5),
            },
          ),
        );
        push(
          makeEffect(
            rng,
            "tilt-wave",
            tensionStart,
            tensionLength,
            movers,
            groupIds(assignments, ["front-moving-heads"]),
            settings,
            {
              intensity: clamp01(0.55 + rise * 0.45),
              speed: cyclesPerSecond(bpm, 8),
              color: colors.color,
              secondaryColor: colors.secondary,
            },
          ),
        );
      }
      return;
    }

    if (section.kind === "drop") {
      const ballyhoo = phrase.index % 2 === 1;
      const moveType = ballyhoo ? "sweep" : "circle";
      push(
        makeEffect(
          rng,
          moveType,
          start,
          length,
          movers,
          groupIds(assignments, ["rear-beams", "front-moving-heads", "lasers"]),
          settings,
          {
            intensity: 1,
            speed: cyclesPerSecond(bpm, ballyhoo ? 4 : 2),
            color: colors.color,
            secondaryColor: colors.secondary,
            fadeInSeconds: 0.05,
            fadeOutSeconds: 0.08,
          },
        ),
      );
      if (phrase.index % 4 === 3) {
        push(
          makeEffect(
            rng,
            "alternating",
            start,
            Math.min(length, 0.5),
            movers,
            groupIds(assignments, ["rear-beams", "front-moving-heads"]),
            settings,
            {
              intensity: 1,
              speed: cyclesPerSecond(bpm, 16),
              color: colors.secondary,
              secondaryColor: colors.color,
            },
          ),
        );
      }
      push(
        makeEffect(
          rng,
          "color-chase",
          start,
          length,
          bars,
          groupIds(assignments, ["led-bars"]),
          settings,
          {
            intensity: clamp01(0.78 + low * 0.22),
            speed: cyclesPerSecond(bpm, 2),
            color: colors.color,
            secondaryColor: colors.secondary,
          },
        ),
      );
      push(
        makeEffect(
          rng,
          "tilt-wave",
          start,
          length,
          washes,
          groupIds(assignments, ["wash"]),
          settings,
          {
            intensity: 0.94,
            speed: cyclesPerSecond(bpm, 4),
            color: colors.secondary,
            secondaryColor: colors.color,
          },
        ),
      );
      return;
    }

    push(
      makeEffect(
        rng,
        "wash",
        start,
        length,
        washes,
        groupIds(assignments, ["wash"]),
        settings,
        {
          intensity: intensity * 0.86,
          color: colors.color,
          secondaryColor: colors.secondary,
        },
      ),
    );
    push(
      makeEffect(
        rng,
        "color-chase",
        start,
        length,
        bars,
        groupIds(assignments, ["led-bars"]),
        settings,
        {
          intensity: intensity * 0.9,
          speed: cyclesPerSecond(bpm, 4),
          color: colors.color,
          secondaryColor: colors.secondary,
        },
      ),
    );
  });

  if (section.kind === "build-up") {
    push(
      makeEffect(
        rng,
        "blackout",
        Math.max(section.startSeconds, section.endSeconds - 0.22),
        0.22,
        [...movers, ...washes, ...bars, ...blinders, ...strobes],
        [],
        settings,
        {
          intensity: 1,
          fadeInSeconds: 0.01,
          fadeOutSeconds: 0.01,
        },
      ),
    );
  }

  if (section.kind === "drop") {
    push(
      makeEffect(
        rng,
        "blinder-hit",
        section.startSeconds,
        0.28,
        blinders,
        groupIds(assignments, ["blinders"]),
        settings,
        {
          intensity: 1,
          fadeInSeconds: 0.01,
          fadeOutSeconds: 0.14,
          color: paletteColors.color,
        },
      ),
    );
    push(
      makeEffect(
        rng,
        "impact",
        section.startSeconds,
        0.42,
        movers,
        groupIds(assignments, ["rear-beams", "blinders"]),
        settings,
        {
          intensity: 1,
          color: paletteColors.color,
          secondaryColor: paletteColors.secondary,
        },
      ),
    );
  }

  return effects;
}
