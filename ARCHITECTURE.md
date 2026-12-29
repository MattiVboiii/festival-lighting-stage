# Festival Lighting Studio — Architecture

The application is a local-first public beta. Domain data is the source of truth. Three.js objects are runtime views of that data and are never serialized.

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
  stage/               Stage domain types, Template 1 mainstage, warehouse scene, Rotterdam dock hall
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

Decoding uses the browser Web Audio API. Heavy analysis prefers workers and falls back to the main thread if a worker does not respond:

- Essentia.js: BPM, beat timestamps, onsets
- Local DSP: band-limited kick, snare, and hat onsets, energy curves, bar-level structure, and optional Silero VAD

Tempo is checked against kick intervals, then refined to a precise BPM so the grid does not drift. Beats are locked to a kick-aligned grid, and kicks are placed on beats that carry a local low-frequency onset. Song form always includes an intro and an outro, with build-ups, drops, verses, and breaks placed from energy, low end, and vocal occupancy. Vocal regions use Silero VAD when the local ONNX model loads. The UI distinguishes these sources.

## Show generation and playback

The generator composes each song as macro, meso, and micro choreography rather than selecting a named look for every phrase. A content fingerprint of the beat grid, energy, flux, events, vocals, and sections identifies the song. Phrase lengths adapt to section type, novelty, and genre. Each phrase assigns fixture-group roles, spatial modes, colors, and trajectory families from normalized multi-scale features, then develops recurring motifs on later drops. Moving heads follow Bézier, spline, orbit, oscillation, or spatial trajectories evaluated from absolute show time, with per-fixture phase and amplitude. Accents are budgeted by confidence, cooldown, and phrase role; strobes are selected hits with rate and duty-cycle limits. The evaluator compiles fixture membership and active intervals once per show, blends attributes by priority, and lets blackout win. Intros, outros, breaks, and vocal phrases light fewer groups and keep motion small. Build-ups add groups as energy rises, tighten movement, and brighten toward white. Event hits only affect fixtures that the current phrase already has on. Kick shake is not used. The generated show stores beat times, drum events, vocal regions, section pulse amounts, phrase records, and energy curves so intensity follows the music. The same analysis and seed produce the same show.

Playback uses the HTML audio element as the authoritative clock. `requestAnimationFrame` reads `audio.currentTime` and evaluates fixture states from the show timeline, so pause, resume, and seeking stay aligned. Moving heads slew toward those targets at realistic pan and tilt speeds, and they snap only when playback seeks.

When a generated show is previewed, fixture pan, tilt, dimmer, color, wash, blinder, strobe, and laser values come from that evaluation rather than from sequential event playback. Moving heads drive physically based spotlights so the beam that is drawn in the air is the same light that lands on the floor and walls. Moving-head shafts are raymarched volumes with a Gaussian cross-section. Each shaft stops at the scene depth of the first surface in front of the camera, and a soft surface pool marks the contact halo. Wide static fixtures light the room with spotlights instead of cone volumes. Lasers use shaded shafts rather than a light per fixture. The viewport uses physically based materials, image-based environment lighting, one shadow-casting directional light, and bloom. Full path tracing is not used because the editor has to stay interactive while fixtures and the camera move.

## Persistence

Projects are stored as a versioned `fls-project` payload. Schema version 1 projects migrate to version 2, version 2 projects remount the template fixtures under the trusses, version 3 projects rebuild the mainstage rig so every truss is supported, version 4 projects refresh the warehouse scene and add lasers, and version 5 projects drop the temporary roof LED strips. New projects can start from Template 1, the outdoor EDM mainstage, Template 2, an indoor warehouse rave hall, or Template 3, a high-ceiling Rotterdam dock hall. Audio assets live in a separate IndexedDB table keyed by project.

## Coordinate system

- Unit: meters
- X: left / right
- Y: up
- Z: front / back
- Audience stands on negative Z
- The stage faces negative Z
