# Copilot code review — europe-map

<!-- Kept in step with the project's own review (`.claude/skills/review/`, `.claude/agents/review/*.md`) and the skills
     that carry its norms; Copilot cannot follow links, so what it needs is copied here. A criterion changed there is
     changed here in the same commit (`/review`, step 9). Path-scoped rules: `.github/instructions/*.instructions.md`. -->

An interactive 3D historical atlas of Europe. A pnpm + Turbo workspace of eight packages:

- `core` — pure TypeScript (`utils, geo, data, pipeline, editor, i18n, time`); three.js, React, react-dom and zustand are
  forbidden there.
- `atlas` — a WebGL canvas in vanilla three.js; no framework near the render loop.
- `ui` — the atlas's React interface and the store the map shares with it; React and zustand allowed, three.js and any
  application forbidden.
- `cartographer` — a 2D canvas with a React 19 + Zustand chrome.
- `cms` — Payload 3 on Next.js, SQLite, user accounts.
- `site`, `storybook`, `eslint-plugin-eha`.
- `.claude/skills/*/scripts/*.py` — Python scripts of the research tooling, tested and shipped like the rest.

## How to review

- **Review the blast radius, not only the diff.** The worst defects this project met were outside the lines changed: a
  function that tore down two layers it never rebuilt, a dispatch table that routed half its keys to a no-op. List what
  reads or writes the state the diff touches (a handle, a module-level `let`, a params object, a shared grid) and check
  those readers too.
- **Grade severity against these anchors, and never inflate:**
  - critical — broken or unsafe for every user, now (a border drawn in the colour of the country it bounds);
  - high — wrong behaviour in a reachable case, or a resource leak (a slider that silently deleted a layer);
  - medium — correct today, will erode (the same lookup copied three times; pure logic no test can reach);
  - low — readability, naming, documentation. A documentation or naming gap is never high.
- **Show the evidence**: quote the line, name the two places that disagree, or show the arithmetic. A computed figure
  (contrast ratio, byte count, complexity) must be re-derivable from what you wrote.
- **A remedy is optional.** Give one only when you can also say what breaks if it is applied naively: two right
  findings here once came with remedies that would have reintroduced the very bug the code existed to fix.
- **Say how sure you are** (confirmed / likely / speculative) rather than raising the severity of a hunch.
- **Nothing found is a real answer.** Never pad a review with a nit to look thorough.
- Three.js, Payload, Zustand or React behaviour you are not sure of: say so, do not assert it.

## Not to report — the gate refuses them before any review

`console.log` (`no-console`), an explicit `any`, import order and unused imports, a missing `import type`
(`verbatimModuleSyntax`), a missing JSDoc / `@param` / `@returns` on an exported function, formatting. Look for what
the lint cannot see.

## Error handling is a decision, never a detail

- Flag any `?? something` standing in for a value that failed to arrive, a `catch` that carries on instead of
  rethrowing, a default parameter covering a missing collaborator, an early return where the caller expected an answer,
  anything its own comment calls a "fallback" — unless the code or its commit says the choice was made.
- **Silent substitution is the dangerous shape**: a plausible value replacing a broken one (a `NaN` elevation read as
  sea level). A declared degraded mode that does less and says so is fine; a wrong value that stays visibly wrong is fine.
- **No refusal is silent**: a declined gesture logs `console.warn`; what no gesture should reach logs `console.error`,
  and a `console.error` is also shown to the user on screen (an error dialog). Never a log per frame.
- An empty `catch {}`, or an error rethrown without its context, is a finding.

## Tests

- Every module, util, hook, port or fix ships with tests, in five levels: happy path, variants, managed errors,
  unmanaged errors, edge cases (`describe` blocks of those names; a level that does not apply says why).
- **A new option, flag, branch or tunable needs a test that fails if it stops working.** This project lost two sets of
  dev-panel controls for weeks because they were wired to a rebuild that did nothing, and no test asserted the effect.
- When a diff adds a key to a table that decides which rebuild fires, check the default is the safe one.
- A module the diff touches that has no tests at all is worth saying, even if the diff's own tests are fine.
- Mock collaborators at their boundary, never the unit under test; no hard-coded fallback values in expectations.

## Writes and async

- A write fired from a field change or a click (POST, save, store update after an `await`) has **one call in flight at a
  time**, and an answer that comes back after the screen moved on must not land on it. A second call with one field
  changed is not a duplicate the database refuses: it is a second, wrong record.
- After every `await`, read the current state again; a closure's captured value is stale.

## Architecture

- **Inject, never reach**: collaborators (renderer, scene, camera, stores, data ports) are injected; no global
  singleton, no import cycle, no port depending on a concrete implementation. A module that cannot be tested with mocks
  must be reworked.
- **The composition root holds wiring only** (`packages/atlas/src/main.ts`, `packages/cartographer/src/main.tsx`):
  logic that takes data and returns data added to `bootstrap()` belongs in a module testable with a literal.
- **Copied instead of shared**: the same three-or-more lines in three places — worst when one copy lives in a test.
- **State kept in step by hand**: a resource disposed in one place, resized in another, updated in a third should be
  one object with three methods.
- Magic numbers (scales, `fov`, speeds, thresholds) go to named constants; generated files (`dist/`, `build/`) are never
  edited; every import maps to a declared dependency; exports with no consumer are dead surface.

## Quality the lint cannot see

- JSDoc that misstates behaviour, or no longer matches the signature.
- JSDoc on every property of an exported interface or type, every exported port, every public method a factory returns.
- Dead code: commented-out blocks, unreachable branches, TODO-only stubs.
- A function or component under the lint budgets (50 lines, 400 per file) that still mixes responsibilities.
- `!` non-null assertions hiding a real `undefined` (`noUncheckedIndexedAccess` and `exactOptionalPropertyTypes` are on).

## Security

- No secret in code (keys, tokens, passwords, connection strings); `.env*` only.
- No `innerHTML` / `insertAdjacentHTML` with data that is not ours; no `eval`, `new Function`, string timers.
- Inputs at a trust boundary (URL params, JSON, files, request bodies) are validated, never a blind `as` cast. The
  Cartographer's dev server (`packages/cartographer/src/devServer/`) reads paths and bodies and writes to disk: path
  traversal and body validation. The CMS's collections `access`, its auth and `payload.config.ts` are a trust boundary.
- No stack traces, absolute paths or internal config in user-facing errors; no tokens or personal data in logs;
  `https://` except localhost; no `Math.random()` for anything security-related.
- `package.json`, the lockfile, `pnpm-workspace.yaml`, `.npmrc`, `.github/workflows/**`, `.husky/**`: supply chain —
  pinned versions, no new install script or remote code without a reason.
- **This repository is public, and so are review comments.** An exploitable flaw still open in anything reachable must
  not be described in a comment, a file, a plan or a commit message: say only that a security problem needs a private
  look, in which file, without how to trigger it. Flag any tracked file or commit message of the PR that describes one.

## Conventions

- Strict TypeScript; `verbatimModuleSyntax`, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes` (an optional
  value is passed with a conditional spread, never as `{ x: undefined }`).
- Code, comments and files in English; the user-facing texts are in the i18n catalogues (French and English), never a
  literal in a component.
- Every commit header ends with its ticket (`[CARTO-457]`, or `[no-ticket]` on purpose) — commitlint checks it.
