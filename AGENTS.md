<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

## Repository layout

- `src/app/` — Next.js App Router pages (editor, legal, marketing).
- `src/audio/` — decode, resample, playback, and analysis. Analysis runs in the main thread from PCM (`analyzePcm`) or via `runFullAnalysis` (adds Silero VAD).
- `src/lighting/` — fixture inventory, groups, show generation (`show/`), and evaluation to DMX-like fixture state.
- `src/renderer/` — Three.js stage and fixture visualization. Volumetric beams use shared GLSL in `renderer/shaders/`; global haze in `renderer/scene/stageAtmosphere.ts`; reflective indoor deck in `renderer/stage/ReflectiveStageDeck.tsx`; fixture housing materials in `renderer/fixtures/hardware/`; postprocessing in `SceneEffects.tsx` (ACES + selective bloom).
- `src/core/project/` — project schema, serialization, show mutations.
- `src/state/` — Zustand stores (project, analysis, playback, editor).
- `public/` — copied runtime assets (Essentia worker, ONNX VAD) via `scripts/copy-runtime-assets.mjs`.

## Audio analysis pipeline

Signal flow:

1. PCM mono at analysis rate (`analyzePcm` / `runFullAnalysis`).
2. Frame features (`features.ts`): RMS, spectral bands, flux, per-hop arrays.
3. Rhythm (`rhythm.ts`, optional Essentia `RhythmExtractor2013`): BPM candidates, `resolveTempo` (kick IOI, comb grid, octave disambiguation with backbeat vs four-on-the-floor), `refineBeatGrid` (origin lock, kick phase, 32-beat drift nudge).
4. Bars (`bars.ts`): bar-aligned RMS, low, onset, vocal occupancy; drop/buildup ranges; bass dips for pre-drop breaks.
5. Classification (`classify.ts`): heuristic kick/snare/hat/bass/synth/riser/impact; vocals from Silero VAD + harmonic heuristic when ML runs.
6. Genre (`genre.ts`): `musicGenre` from BPM, backbeat, kick density, EDM build signatures, flat-RMS techno cues — not BPM-only.
7. Sections (`sections.ts`, `structure.ts`, `hiphopStructure.ts`): EDM/hardstyle/techno use drop-aligned assembly; hip-hop uses verse/groove/break without forced drops; `fakeDrops.ts` tags hardstyle anti-climaxes.

Outputs land in `AudioAnalysis` (`audio/types.ts`, version 4+ includes `musicGenre`).

Pitfalls:

- Do not commit audio fixtures. Use the gitignored `benchmark-tracks/` folder at the repo root (or `BENCHMARK_TRACKS` / CLI paths) with `scripts/benchmark-analysis.mts`.
- Half/double tempo: trust `disambiguateTempoOctave` and backbeat on 65–110 BPM material.
- Flat-RMS techno needs centroid/high-bar buildups, not only RMS dips.
- Re-run `validateAudioAnalysis` after changing beat or section logic.

## DMX lighting engine

- **Fixtures** — `lighting/inventory.ts`, profiles, groups; moving heads, wash, bars, lasers, strobes, blinders.
- **Show generation** — `lighting/show/generate.ts` orchestrates procedural choreography (`compose/show.ts`, `score/features.ts`, `score/fingerprint.ts`, `paths/trajectories.ts`) and budgeted accents (`compose/accents.ts`). Named looks in `rigLooks.ts` remain optional artistic building blocks. Each phrase is one composition: group roles, spatial mode, trajectory family, colors, and accent budget are chosen from song features so beams, washes, spots, bars, and lasers read as one picture.
- **Phasers** — `lighting/show/phaser.ts`: spread modes (`wings2`, odd-even, left-right, forward-back), transitions (sine, linear, snap, PWM), beat-width steps; applied in `evaluate.ts`. `makeEffect` stores spread, transition, and beat width on the effect.
- **Palettes** — `genre.ts` plus `compose/color.ts`: one primary + one accent + white + amber per genre, then a song-fingerprint identity shift. Color follows section mood and energy rather than swapping every two phrases.
- **Genre sequences** — `genreSequences.ts` gates strobes by section and genre. Build-ups still open sparse and aerial, then add spots, chase faster, and brighten toward white before the drop. Strobes are selected hits with cooldown and rate limits, not beat-by-beat bursts.
- **Rules** — no continuous strobes with full lasers; strobes/lasers gated by section and genre; hip-hop uses beats 2 and 4 for accents, not every kick. Moving heads and washes shutter on those strobe bursts instead of sweeping through drops. Song identity comes from an analysis-content fingerprint so consecutive tracks do not reuse the same choreography.

## Commands

```bash
npm ci
npm run typecheck
npm run lint
npm test
npm run build
mkdir -p benchmark-tracks   # copy local MP3/WAV/FLAC here (never committed)
npx tsx scripts/benchmark-analysis.mts
npx tsx scripts/benchmark-show.mts
# or: BENCHMARK_TRACKS=/other/path npx tsx scripts/benchmark-analysis.mts [paths...]
```

## Invariants

- `AudioAnalysis.version` must match `AUDIO_ANALYSIS_VERSION`.
- Song sections are contiguous, start at 0, end at track duration, always include intro/outro labels.
- Beat grid timestamps are monotonic and within duration.
- Generated shows bump `SHOW_SCHEMA_VERSION` when effect schema changes; older projects regenerate on load if analysis is present.
- Song fingerprints must ignore filename, path, timestamps, and random IDs.
- Trajectory evaluation uses absolute show time so seeking stays deterministic.
- Volumetric beam materials skip scene depth capture (`SKIP_SCENE_DEPTH`) and read the shared depth buffer for occlusion; keep `stageAtmosphereUniforms` in sync when adding new beam shaders.
