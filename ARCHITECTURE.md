# Festival Lighting Studio — Architecture

Phase 1 implements a local-first editor foundation. Domain data is the source of truth. Three.js objects are runtime views of that data and are never serialized.

## Runtime stack

- Next.js App Router, React, TypeScript strict mode
- Tailwind CSS for the editor chrome
- Zustand for project, selection, editor UI, and viewport state
- React Three Fiber, Three.js, and Drei for the viewport
- Dexie / IndexedDB for project persistence
- Vitest for domain and storage tests

## Source layout

```
src/
  app/                 Next.js routes
  core/                IDs, math, project model, serialization, mutations
  stage/               Stage domain types and EDM mainstage template
  lighting/            Fixture profiles, inventory, groups
  storage/             Dexie database and project repository
  state/               Zustand stores and autosave
  renderer/            Three.js scene, stage, fixtures, camera, gizmos
  ui/                  Dashboard and editor chrome
```

Audio, timeline editing, DMX, and export modules are intentionally absent. `LightingShow` exists as an empty extension point.

## Data ownership

`LightingProject` contains:

- metadata and `schemaVersion`
- `Stage` and `StageObject[]`
- `Fixture[]`, `FixtureGroup[]`, `FixtureProfile[]`
- `LightingShow`

Transforms are stored in meters and degrees. The renderer converts degrees to radians at the scene boundary.

Fixture group membership lives on `Fixture.groupId`. Group records store name, color, and visibility. Membership is derived, so later group effects can address fixtures without changing the model.

## State

| Store            | Responsibility                              |
| ---------------- | ------------------------------------------- |
| `projectStore`   | Loaded project, undo/redo history           |
| `selectionStore` | Selected fixtures, groups, or stage objects |
| `editorStore`    | Panels, transform mode, snap, save status   |
| `viewportStore`  | Grid, beams, axes, camera presets           |

The 3D scene reads domain state. Inspector edits and transform-gizmo changes write back through project mutations. There is no second fixture state inside Three.js.

## Rendering

The EDM stage is procedural: deck, LED walls, DJ platform, towers, lattice truss, PA wings, stairs, and barrier. Fixtures are reusable components driven by profiles. Moving heads have base, yoke, and head; pan and tilt rotate those groups. Beams are additive cone meshes. Phase 1 does not create a realtime spotlight per fixture.

Repeated truss braces use instancing. Shared geometries and materials are reused. Beam geometry is disposed when its parameters change.

## Persistence

Projects are stored in IndexedDB as a versioned `fls-project` payload. The repository supports create, list, load, save, rename, and delete. Invalid or unsupported payloads fail with an explicit error instead of loading partial data.

Autosave writes the current project after edits. Reloading the editor restores the last saved project from IndexedDB.

## Coordinate system

- Unit: meters
- X: left / right
- Y: up
- Z: front / back
- Audience stands on negative Z
- The stage faces negative Z
