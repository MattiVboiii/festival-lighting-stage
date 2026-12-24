# Festival Lighting Studio (FLS)

## Technical Project Specification

**Project type:** Local-first 3D festival lighting studio  
**Status:** Public beta. Music-to-lightshow workflow implemented  
**Working name:** Festival Lighting Studio  
**Platform:** Web application  
**Primary target:** Desktop browsers  
**Architecture:** Modular monolith

Phase 1 implementation notes:

- Domain transforms use meters and degrees.
- Fixture group membership is stored on each fixture as `groupId`.
- Project profiles are copied onto each `LightingProject`.
- Persistence uses a versioned `fls-project` IndexedDB payload.
- See `ARCHITECTURE.md` for the current source layout.

---

# 1. Product Vision

Festival Lighting Studio is a professional-grade, browser-based 3D lighting design and visualization application.

Its purpose is to allow users to design festival stages, configure lighting fixtures, analyze music locally, automatically generate synchronized lighting shows, and manually edit those shows in a professional timeline editor.

The long-term goal is to create a serious alternative to existing lighting visualization and programming software.

The application must be designed as a lighting engine with a 3D interface, not as a 3D demo with lighting features added afterwards.

## Core workflow

1. Create a lighting project.
2. Design a festival stage or load a template.
3. Add and configure lighting fixtures.
4. Import a music file.
5. Analyze its musical structure locally.
6. Generate an automatic lighting show.
7. Preview the show in real-time 3D.
8. Edit the show manually.
9. Export the project and render the show as a video.

# 2. Product Principles

- Local-first: no mandatory cloud processing.
- Modular: independent subsystems with explicit interfaces.
- Performance-first: expensive work must not block the UI thread.
- Deterministic: identical inputs and generation settings must produce identical results.
- Extensible: new fixture profiles, effects, analysis algorithms and renderers must be easy to add.
- Editable: automatically generated shows must remain fully editable.
- Professional: the interface should resemble professional lighting and creative software.
- Maintainable: prioritize clean architecture over unnecessary abstractions.

# 3. Technology Stack

| Area                  | Technology                  |
| --------------------- | --------------------------- |
| Framework             | Next.js App Router          |
| Language              | TypeScript                  |
| UI                    | React                       |
| Styling               | Tailwind CSS                |
| UI components         | shadcn/ui where appropriate |
| State management      | Zustand                     |
| 3D engine             | Three.js                    |
| React 3D integration  | React Three Fiber           |
| 3D helpers            | Drei                        |
| Audio playback        | Web Audio API               |
| Audio analysis        | Essentia.js                 |
| Local ML inference    | ONNX Runtime Web            |
| Background processing | Web Workers                 |
| Local database        | IndexedDB through Dexie     |
| Unit testing          | Vitest                      |
| E2E testing           | Playwright                  |

Use compatible stable versions. Verify peer dependencies before installing packages.

Do not install every planned dependency immediately. Only introduce dependencies when their corresponding functionality is implemented.

# 4. Application Structure

The long-term application contains five main workspaces.

## Dashboard

- Create projects.
- Open existing projects.
- Duplicate projects.
- Manage project metadata.

## Stage Designer

- Build and edit 3D festival stages.
- Place trusses and stage objects.
- Add lighting fixtures.
- Organize fixtures into groups.
- Configure fixture positions and properties.

## Music Analyzer

- Import audio.
- Display waveform and spectrogram.
- Detect BPM and beats.
- Detect transients and sound events.
- Identify builds, breaks, drops and other song sections.
- Allow manual corrections.

## Lighting Studio

- Program individual fixtures.
- Create fixture groups.
- Apply lighting effects.
- Generate automatic shows.
- Edit generated lighting sequences.

## Export Studio

- Export video renders.
- Configure rendering quality.
- Export and import project files.

Only the Dashboard and the foundational Stage Designer are required in Phase 1.

# 5. Interface Design

The interface uses a hybrid visual language inspired by professional lighting consoles and modern creative software.

## Visual direction

- Dark interface.
- Neutral charcoal and gray surfaces.
- Subtle borders and separators.
- Compact professional controls.
- Restrained accent colors.
- Clear typography hierarchy.
- Minimal unnecessary decoration.
- Dense but readable workspace.

## Editor layout

- Top: application menu, project name, save status, undo/redo and playback controls.
- Left: scene hierarchy and fixture library.
- Center: large interactive 3D viewport.
- Right: properties inspector.
- Bottom: collapsible timeline and playback panel.

The 3D viewport must remain the dominant element.

# 6. Initial Stage Template

The first template is a large modern EDM festival mainstage.

## Stage architecture

- Large central LED wall.
- Two side LED screens.
- Central DJ platform.
- Raised side towers.
- Upper truss structure.
- Multiple horizontal trusses.
- Vertical truss towers.
- Front lighting truss.
- Rear lighting trusses.
- Ground-level lighting positions.

The stage should look like a believable professional EDM festival installation, not a primitive collection of cubes.

Use original procedural geometry and simple materials initially. Do not rely on copyrighted third-party stage assets.

## Initial fixture inventory

| Fixture type     | Quantity |
| ---------------- | -------: |
| Moving Head Beam |       12 |
| Moving Head Spot |        8 |
| Moving Head Wash |        8 |
| LED Bars         |       12 |
| Blinders         |        8 |
| Strobes          |        4 |
| Total            |       52 |

Fixtures must be actual interactive scene objects, not static decorations.

# 7. Architecture

Use a modular monolith.

The long-term source structure should separate:

- core/
- audio/
- lighting/
- stage/
- renderer/
- timeline/
- storage/
- ui/
- shared/

Do not create empty modules without a concrete purpose.

## Core responsibilities

The core engine owns:

- Project data.
- Stage data.
- Fixture state.
- Show data.
- Playback state.
- Serialization contracts.

The renderer must never become the source of truth for project or lighting data.

## Data ownership

Use one authoritative state model.

- Zustand manages application and editor state.
- Domain logic belongs in framework-independent TypeScript modules.
- Three.js objects are runtime representations of domain data.
- UI components must not directly manipulate unrelated scene internals.

# 8. Core Domain Models

Use explicit TypeScript types.

Initial models:

- LightingProject
- Stage
- StageObject
- Fixture
- FixtureProfile
- FixtureState
- FixtureGroup
- LightingShow
- LightingEffect
- LightingCue
- AudioAssetReference
- AudioAnalysis
- SongSection
- BeatEvent
- TransientEvent
- SoundEvent

Example fixture state:

```ts
interface FixtureState {
  pan: number;
  tilt: number;
  dimmer: number;
  color: {
    r: number;
    g: number;
    b: number;
  };
  zoom: number;
  focus: number;
  strobe: number;
  gobo: number;
}
```

Internal fixture values should use normalized values where appropriate. DMX channel encoding is a future output concern and must not dictate the internal data model.

# 9. Coordinate System

Use meters as the internal world unit.

- X: left/right.
- Y: vertical/up.
- Z: front/back.
- The audience stands on the negative Z side.
- The stage faces the negative Z direction.

Keep coordinate conventions consistent across all stage objects, fixtures and camera controls.

# 10. Renderer Architecture

The renderer is responsible for translating domain data into a Three.js scene.

It must support:

- Stage geometry.
- Fixture housings.
- Fixture movement.
- Visible light beams.
- Fixture colors.
- Basic illumination.
- Camera controls.
- Selection visualization.

Use React Three Fiber for scene integration.

Keep expensive rendering logic outside unnecessary React re-renders.

Use instancing for repeated geometry where appropriate.

Do not create an expensive realtime spotlight for every fixture. Use optimized beam meshes and selective real light sources.

Advanced volumetric lighting, haze simulation and custom production-quality shaders are later-phase requirements.

# 11. Lighting Engine Architecture

The future lighting engine must support:

## Fixtures

- Pan and tilt.
- Dimmer.
- RGB/RGBW color.
- Zoom.
- Focus.
- Gobo.
- Strobe.
- Fixture-specific capabilities.

## Fixture groups

- Group assignment.
- Multi-fixture control.
- Group-based effects.
- Individual fixture offsets.

## Effects

- Circle.
- Sweep.
- Fan.
- Wave.
- Chase.
- Random.
- Strobe burst.
- Color chase.
- Alternating.
- Pulse.
- Tilt wave.

The show generator must be deterministic and support reproducible seeds.

# 12. Audio Analysis Architecture

Audio processing must be entirely local.

Use:

- Web Audio API.
- Essentia.js.
- WebAssembly.
- Web Workers.
- ONNX Runtime Web where appropriate.

The future analyzer must support:

- BPM estimation.
- Beat tracking.
- Onset detection.
- Transient detection.
- Kick and drum detection.
- Spectral analysis.
- RMS and energy analysis.
- Vocal detection.
- Sound classification.
- Song structure segmentation.
- Build-up and drop detection.

Separate audio feature extraction from musical interpretation.

Keep an AudioAnalysisProvider abstraction so different analysis engines can be introduced later.

Verify licensing requirements before using third-party libraries in a distributed commercial product.

# 13. Playback and Synchronization

The long-term playback engine must use a shared audio-based time reference.

Audio playback, lighting playback and timeline position must remain synchronized.

Do not rely on JavaScript setInterval or setTimeout as the primary playback clock.

Use audio scheduling and requestAnimationFrame for appropriate rendering updates.

# 14. Storage

The application is local-first.

Use IndexedDB for persistent project storage.

The storage architecture must eventually support:

- Project persistence.
- Stage assets.
- Audio assets.
- Autosave.
- Schema migration.
- Import/export.
- Recovery after unexpected reloads.

Never use temporary blob URLs as permanent asset references.

Project exports should eventually use a portable project package containing metadata and associated assets.

# 15. Performance Requirements

Initial target:

- Smooth 60 FPS editor experience on capable desktop hardware.
- Responsive UI during scene interaction.
- No unnecessary React rerendering.
- No heavy calculations on the main thread.
- Efficient repeated geometry.
- Controlled shadow and lighting costs.

The application must degrade gracefully on less powerful hardware.

Measure performance instead of assuming it is acceptable.

# 16. Phase 1 — Foundation

## Scope

Build:

- Next.js application.
- Professional dashboard.
- Project creation.
- Editor workspace.
- Interactive Three.js viewport.
- Initial EDM mainstage.
- Fixture placement.
- Fixture selection.
- Fixture transforms.
- Properties inspector.
- Scene hierarchy.
- Basic fixture groups.
- Project serialization.
- Basic local persistence.

## Explicitly out of scope

Do not implement:

- Audio analysis.
- Automatic show generation.
- Full lighting effects library.
- Full timeline editor.
- Advanced volumetric rendering.
- Video export.
- Physical DMX output.
- Cloud services.
- User authentication.

## Acceptance criteria

Phase 1 is complete when:

1. The application starts successfully.
2. A user can create a project.
3. The EDM stage loads correctly.
4. The stage can be inspected using camera controls.
5. Fixtures can be selected in the viewport.
6. Fixtures can be selected through the hierarchy.
7. Fixture properties can be edited.
8. Fixture transforms update the actual 3D scene.
9. Basic fixture groups work.
10. Project data can be serialized and restored.
11. The project survives a browser reload if local persistence is implemented.
12. No major console errors or TypeScript errors remain.
13. Automated tests cover the important domain functionality.

# 17. Development Rules

- TypeScript strict mode.
- No `any` unless justified and documented.
- Avoid unnecessary dependencies.
- No hardcoded fixture data scattered across components.
- Keep domain logic separate from rendering.
- Use reusable components.
- Provide meaningful loading and error states.
- Test important functionality.
- Do not silently swallow errors.
- Keep documentation current.
- Do not implement future-phase features prematurely.
- Never claim functionality is complete without verifying it.

# 18. Future Roadmap

Phase 1: Foundation and Stage Designer.

Phase 2: Fixture Engine and Lighting Renderer.

Phase 3: Local Audio Analyzer.

Phase 4: Automatic Show Generator.

Phase 5: Professional Timeline Editor.

Phase 6: Advanced Rendering, Export and Product Polish.

The architecture must accommodate all these phases without requiring a complete rewrite.
