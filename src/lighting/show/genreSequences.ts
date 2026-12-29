import type { MusicGenre } from "@/audio/types";
import type { SongSection } from "@/audio/types";
import type { PhraseCue } from "@/lighting/show/choreography";
import type { PhaserSpread, PhaserTransition } from "@/lighting/show/phaser";

export interface GenrePhaserDefaults {
  spread: PhaserSpread;
  transition: PhaserTransition;
  widthBeats: number;
}

export function phaserDefaultsForGenre(genre: MusicGenre): GenrePhaserDefaults {
  switch (genre) {
    case "techno":
      return { spread: "wings2", transition: "sine", widthBeats: 8 };
    case "edm":
      return { spread: "linear", transition: "linear", widthBeats: 4 };
    case "hardstyle":
      return { spread: "odd-even", transition: "snap", widthBeats: 2 };
    case "hiphop":
      return { spread: "none", transition: "sine", widthBeats: 4 };
  }
}

const NO_FX_SECTIONS = new Set<SongSection["kind"]>([
  "intro",
  "verse",
  "break",
  "outro",
  "melodic",
]);

export function applyGenreSequenceRules(
  genre: MusicGenre,
  sectionKind: SongSection["kind"],
  cue: PhraseCue,
  phraseBars: number,
): PhraseCue {
  const next = { ...cue, cast: { ...cue.cast } };
  const sparseFx =
    NO_FX_SECTIONS.has(sectionKind) ||
    sectionKind === "build-up" && phraseBars < 8;

  if (sparseFx) {
    next.cast.lasers = false;
  }

  switch (genre) {
    case "techno":
      if (sectionKind === "intro" || sectionKind === "break") {
        next.cast.lasers = false;
        next.beamIntensity *= 0.55;
        next.washIntensity *= 0.35;
      }
      if (sectionKind === "drop" && phraseBars >= 16) {
        next.cast.lasers = cue.scene === "drop";
      }
      next.moveBeats = Math.max(next.moveBeats, 8);
      break;
    case "edm":
      if (sectionKind === "build-up") {
        next.barPattern = phraseBars >= 8 ? "chase" : "wash";
      }
      if (sectionKind === "drop") {
        next.beamSlice = "all";
        next.cast.lasers = true;
      } else {
        next.cast.lasers = false;
      }
      break;
    case "hardstyle":
      if (sectionKind === "fake-drop") {
        next.cast.lasers = false;
        next.cast.beams = false;
        next.washIntensity *= 0.6;
      }
      if (sectionKind === "drop" || sectionKind === "groove") {
        next.moveBeats = Math.max(6, next.moveBeats);
      }
      break;
    case "hiphop":
      next.cast.lasers = false;
      if (sectionKind === "verse" || sectionKind === "intro") {
        next.cast.beams = next.beamIntensity > 0.5;
        next.barPattern = "wash";
      }
      if (sectionKind === "groove") {
        next.barPattern = "chase";
        next.cast.bars = true;
      }
      break;
  }

  return next;
}

export function allowStrobes(
  genre: MusicGenre,
  sectionKind: SongSection["kind"],
): boolean {
  if (NO_FX_SECTIONS.has(sectionKind)) {
    return false;
  }
  if (genre === "hiphop") {
    return sectionKind === "groove" || sectionKind === "drop";
  }
  if (genre === "techno") {
    return sectionKind === "drop";
  }
  return sectionKind === "drop" || sectionKind === "build-up";
}

export function allowLasers(
  genre: MusicGenre,
  sectionKind: SongSection["kind"],
  isPeakPhrase: boolean,
): boolean {
  if (NO_FX_SECTIONS.has(sectionKind) || sectionKind === "build-up") {
    return false;
  }
  if (genre === "hiphop") {
    return false;
  }
  if (genre === "hardstyle") {
    return (
      (sectionKind === "drop" || isPeakPhrase) &&
      sectionKind !== "fake-drop"
    );
  }
  if (genre === "techno") {
    return sectionKind === "drop" && isPeakPhrase;
  }
  return sectionKind === "drop";
}