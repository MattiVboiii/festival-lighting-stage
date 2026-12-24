# Contributing

Festival Lighting Studio is a public beta. Bug reports, analysis corrections, and focused pull requests are welcome.

## Setup

```bash
npm install
npm run dev
```

## Before opening a change

```bash
npm run lint
npm run typecheck
npm test
npm run build
```

Keep domain logic in `src/core`, `src/audio`, `src/lighting`, and `src/stage`. Three.js objects are runtime views and are not serialized.

This repository is licensed under AGPL-3.0-or-later. Contributions are accepted under the same license.
