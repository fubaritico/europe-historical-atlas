---
applyTo: 'packages/atlas/src/**,packages/core/src/**'
excludeAgent: 'coding-agent'
---

# The atlas (vanilla three.js) and core

<!-- From `.claude/CLAUDE.md` (three.js), `.claude/rules/modular-architecture.md`, `.claude/rules/error-handling.md`,
     `.claude/rules/tests.md`. Changed there, changed here in the same commit. -->

- `core` is pure TypeScript: no three.js, React, react-dom or zustand; its tests run under `node`, never with a jsdom
  pragma. It is consumed through subpath exports, never a barrel (that keeps three.js out of the worker chunk).
- Scene modules have one responsibility (renderer, camera, controls, relief mesh, picking…) and get renderer, scene and
  camera **injected** — never a global singleton.
- **Every geometry, material and texture is `dispose()`d on teardown**; a `scene.remove()` without it is a GPU leak
  (high).
- `packages/atlas/src/main.ts` is the composition root: create, inject, connect, tear down. Data-in, data-out logic added
  to `bootstrap()` belongs in a module testable with a literal.
- Two overlapping async rebuilds resolve out of order: the latest request wins (`utils/latestOnly`), checked after every
  `await`, per side effect.
- **The atlas shows a whole map or an error screen, never a half-made map**: before the first map, a failure gives an
  error screen saying where loading broke; after it, a modal over a veil, with « Réessayer » when recoverable. A
  `console.error` stays, and is shown on screen too.
- Silent substitution is a finding: a `NaN` that becomes zero or sea level hides a defect; a `NaN` that stays visible
  reports it.
- three.js API use you are not sure of: say so rather than assert; the project checks it against the three.js source.
- Tests: scene modules built with mocked renderer/scene/camera; `dispose()` asserted (edge cases); picking with a mocked
  raycaster, a hit and a miss.
