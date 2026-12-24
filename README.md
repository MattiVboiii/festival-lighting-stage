# Festival Lighting Studio

Local-first 3D festival lighting editor. Phase 1 covers project management, the EDM mainstage viewport, fixture placement, selection, groups, and IndexedDB persistence.

## Requirements

- Node.js 24 or newer
- npm

## Setup

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Scripts

```bash
npm run dev        # development server
npm run build      # production build
npm run start      # serve the production build
npm run lint       # ESLint
npm run typecheck  # TypeScript
npm test           # Vitest
```

## Workflow

1. Create a project from the dashboard.
2. Inspect the EDM stage in the viewport.
3. Select fixtures in the viewport or hierarchy.
4. Edit transforms, pan/tilt, color, and group assignment in the inspector.
5. Reload the editor to restore the saved project from local storage.

See `PROJECT_SPEC.md` for the product specification and `ARCHITECTURE.md` for the implemented structure.
