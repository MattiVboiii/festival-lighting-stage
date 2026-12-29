import type { SongSection } from "@/audio/types";
import type { ShowPhrase } from "@/lighting/show/beatSync";
import type { MusicalScore } from "@/lighting/show/score/features";
import type { PhraseFeel } from "@/lighting/show/phraseFeel";

export function phraseBeatsForSection(input: {
  kind: SongSection["kind"];
  genre: string;
  durationSeconds: number;
  feel: Pick<PhraseFeel, "novelty" | "density" | "shape">;
}): number {
  if (input.kind === "build-up") {
    return (input.feel.novelty ?? 0) > 0.45 ? 4 : 8;
  }
  if (input.kind === "drop" || input.kind === "fake-drop") {
    if (input.genre === "techno") {
      return 16;
    }
    return (input.feel.novelty ?? 0) > 0.5 || input.feel.shape === "impact" ? 8 : 16;
  }
  if (input.kind === "intro" || input.kind === "outro" || input.kind === "break") {
    if (input.durationSeconds > 18) {
      return 32;
    }
    return input.durationSeconds > 10 ? 16 : 8;
  }
  if (input.genre === "techno" || input.genre === "hiphop") {
    return input.durationSeconds > 16 ? 32 : 16;
  }
  return input.feel.density > 0.62 ? 8 : 16;
}

function mergeShortPhrases(
  phrases: ShowPhrase[],
  minSeconds: number,
  sectionEnd: number,
): ShowPhrase[] {
  if (phrases.length <= 1) {
    return phrases;
  }
  const merged: ShowPhrase[] = [];
  for (const phrase of phrases) {
    const previous = merged.at(-1);
    const length = phrase.endSeconds - phrase.startSeconds;
    if (previous && length < minSeconds) {
      previous.endSeconds = phrase.endSeconds;
      continue;
    }
    merged.push({ ...phrase, index: merged.length });
  }
  const last = merged.at(-1);
  if (last && last.endSeconds < sectionEnd) {
    last.endSeconds = sectionEnd;
  }
  return merged.map((phrase, index) => ({ ...phrase, index }));
}

export function adaptivePhrasesForSection(
  section: SongSection,
  beatTimes: readonly number[],
  score: MusicalScore,
  genre: string,
  feel: Pick<PhraseFeel, "novelty" | "density" | "shape">,
): ShowPhrase[] {
  const duration = Math.max(0.05, section.endSeconds - section.startSeconds);
  const phraseBeats = phraseBeatsForSection({
    kind: section.kind,
    genre,
    durationSeconds: duration,
    feel,
  });
  const beats = beatTimes.filter(
    (time) =>
      time >= section.startSeconds - 0.001 && time < section.endSeconds - 0.001,
  );
  if (beats.length < 2) {
    return [
      {
        startSeconds: section.startSeconds,
        endSeconds: section.endSeconds,
        index: 0,
      },
    ];
  }

  const interval =
    beats.length > 1 ? Math.max(0.2, (beats[1] ?? 0) - (beats[0] ?? 0)) : 0.5;
  const minPhraseSeconds = Math.max(0.9, interval * 3.5);
  const phrases: ShowPhrase[] = [];
  let beatIndex = 0;
  while (beatIndex < beats.length) {
    let length = phraseBeats;
    const startBeat = beats[beatIndex] ?? section.startSeconds;
    const tentativeEnd = beats[beatIndex + length] ?? section.endSeconds;
    const bar = score.bars.find(
      (entry) =>
        entry.startSeconds >= startBeat - 0.05 &&
        entry.startSeconds < tentativeEnd &&
        entry.novelty > 0.42,
    );
    if (bar && length >= 8) {
      const splitIndex = beats.findIndex(
        (time) => Math.abs(time - bar.startSeconds) < 0.08,
      );
      const remaining = beats.length - splitIndex;
      if (
        splitIndex > beatIndex + 3 &&
        splitIndex < beatIndex + length &&
        remaining >= 4
      ) {
        length = splitIndex - beatIndex;
      }
    }
    const endBeat = beats[beatIndex + length] ?? section.endSeconds;
    const startSeconds = phrases.length === 0 ? section.startSeconds : startBeat;
    const endSeconds =
      beatIndex + length >= beats.length ? section.endSeconds : endBeat;
    if (endSeconds - startSeconds > 0.04) {
      phrases.push({
        startSeconds,
        endSeconds,
        index: phrases.length,
      });
    }
    beatIndex += Math.max(1, length);
  }

  if (phrases.length === 0) {
    return [
      {
        startSeconds: section.startSeconds,
        endSeconds: section.endSeconds,
        index: 0,
      },
    ];
  }
  return mergeShortPhrases(phrases, minPhraseSeconds, section.endSeconds);
}
