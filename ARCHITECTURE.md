# Festival Lighting Studio — Architecture

The application is a local-first editor. Domain data is the source of truth. Three.js objects are runtime views of that data and are never serialized.

## Runtime stack

- Next.js App Router, React, TypeScript strict mode
- Tailwind CSS for the editor chrome
- Zustand for project, selection, editor UI, viewport, analysis, and playback state
- React Three Fiber, Three.js, and Drei for the viewport
- Dexie / IndexedDB for project and audio persistence
- Essentia.js for local BPM, beat, and onset analysis
- ONNX Runtime Web with a locally bundled Silero VAD model for voice activity
- Vitest for domain, analysis, show, and storage tests

## Source layout

```
src/
  app/                 Next.js routes
  audio/               Decode, analysis, playback clock, session workflow
  core/                IDs, math, project model, serialization, mutations
  stage/               Stage domain types, Template 1 mainstage, warehouse scene
  lighting/            Fixture profiles, inventory, groups, show generation
  storage/             Dexie database, project repository, audio assets
  state/               Zustand stores and autosave
  renderer/            Three.js scene, stage, fixtures, camera, gizmos
  ui/                  Dashboard and editor chrome
```

## Data ownership

`LightingProject` contains:

- metadata and `schemaVersion`
- `Stage` and `StageObject[]`
- `Fixture[]`, `FixtureGroup[]`, `FixtureProfile[]`
- `AudioAsset` metadata and `AudioAnalysis`
- `LightingShow` with optional `GeneratedLightingShow`

Transforms are stored in meters and degrees. The renderer converts degrees to radians at the scene boundary.

Fixture group membership lives on `Fixture.groupId`. The show generator maps those groups onto roles such as rear beams, washes, blinders, and strobes.

Audio blobs are stored in IndexedDB. Projects keep metadata, analysis, and generated shows only. Temporary object URLs are created for playback and revoked on dispose.

## Audio analysis

Decoding uses the browser Web Audio API. Heavy analysis runs in workers:

- Essentia.js worker: BPM, beat timestamps, onsets
- Analysis worker: spectral features, transients, heuristic sound events, section detection, optional Silero VAD

Kick, snare, hi-hat, bass, synth, riser, and impact labels are heuristic DSP detections. Vocal regions use Silero VAD when the local ONNX model loads. The UI distinguishes these sources.

## Show generation and playback

The generator converts analysis, sections, and fixture groups into time-evaluable lighting effects. Each section keeps one pattern and palette, while beat events only pulse dimmer and intensity follows local energy. The generated show also stores beat times, section pulse amounts, and energy curves so playback can dim and chase against the music. The same analysis and seed produce the same show.

Playback uses the HTML audio element as the authoritative clock. `requestAnimationFrame` reads `audio.currentTime` and evaluates fixture states from the show timeline, so pause, resume, and seeking stay aligned. Moving heads slew toward those targets at realistic pan and tilt speeds, and they snap only when playback seeks.

When a generated show is previewed, fixture pan, tilt, dimmer, color, wash, blinder, and strobe values come from that evaluation rather than from sequential event playback. Wash and spot fixtures also drive a small number of real spotlights, while beams use shaded cones rather than a light per fixture. A stage haze volume scatters those beams in the air so shafts stay visible between the fixture and the surface they hit.

## Persistence

Projects are stored as a versioned `fls-project` payload. Schema version 1 projects migrate to version 2, version 2 projects remount the template fixtures under the trusses, and version 3 projects rebuild the mainstage rig so every truss is supported. New projects can start from Template 1, the outdoor EDM mainstage, or Template 2, an indoor warehouse rave hall. Audio assets live in a separate IndexedDB table keyed by project.

## Coordinate system

- Unit: meters
- X: left / right
- Y: up
- Z: front / back
- Audience stands on negative Z
- The stage faces negative Z
