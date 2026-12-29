import type { MusicGenre, SongSection } from "@/audio/types";

const NO_FX_SECTIONS = new Set<SongSection["kind"]>([
  "intro",
  "verse",
  "break",
  "outro",
  "melodic",
]);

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
