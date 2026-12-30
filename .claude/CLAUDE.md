# europe-map — Claude Code Instructions

## Project

**Interactive 3D historical atlas of Europe.** A relief map of Europe rendered in 3D, navigable with the
camera (arrow keys), with clickable polygons. End goal: one map per century (1st → 21st); clicking a
region shows a historical event (battle, political decision, invention…), its consequences and its actors.

- **Stack**: **TypeScript** + **Vite** (bundler + HMR), web-only. **pnpm workspace of nine packages** — `core`, `ui`, `atlas`,
  `cartographer`, `cms` (Payload), `site`, `storybook`, the lint plugin `eslint-plugin-eha` and the n8n project `n8n` (the flowchart that builds a map) — orchestrated by **Turbo**, with one declared version per dependency in `pnpm-workspace.yaml`'s catalogue.
- **Three applications, and they do not render alike.** The **atlas** is a WebGL canvas in **vanilla
  three.js** — no framework anywhere near the render loop. The **Cartographer** is a **2D canvas** with a
  **React + Zustand** chrome (the dev's call, 2026-09-29): its chrome *is* the application, which is what a
  component library is for. The **CMS** (`packages/cms`) is a Payload + Next app for places and events, local only,
  its server anyone's to start, stop or restart (the dev, 2026-12-09). `@europe-historical-atlas/core` is a resource, pure TypeScript, and is forbidden
  three.js, React, react-dom and zustand **by ESLint**. `@europe-historical-atlas/ui` is a resource too — the atlas's
  React interface and the store the map shares with it (2026-12-02), React and zustand allowed, three.js and any
  application forbidden **by ESLint**.
- **The design system is `fubaritico-ds`**, as an external dependency (decided 2026-09-24). The atlas uses it
  for its flat interface over the canvas, **in React** (the dev, 2026-11-08; `rules/architecture.md`), wired since ATLAS-519 (2026-11-24); the interface lives in `packages/ui` since 2026-12-02, to be shared with the coming site
  (`files/plans/atlas/site-routing.md` § 4b). `Lerna`, `Nx` and Tailwind remain refused here.
  **Storybook**, refused until then, is **the atlas's interface workshop since 2026-11-30** (the dev:
  `packages/storybook`, a story per component — Playground and Showcase — and a screen of it all over a still of the
  map, `pnpm dev:storybook`, skill `/story`); the Cartographer keeps its workbench. A reference to Stencil is about that design system's web-component variant, not about this repo.
- **Relief**: extracted from a black & white heightmap (elevation bitmap) → displacement of a subdivided plane.
- **Historical borders**: a separate layer, versioned by date (relief is stable over time, the political
  partition is not).

Full plan and milestones: **`files/plans/roadmap.md`**.

## Foundations — the management of uncertainty (DESIGN-262, the dev's call, 2026-10-19)

The ground every decision stands on — **think with these words and challenge with them**. Full text, read on
demand: `files/plans/evidence-system.md`; definitions: `files/plans/glossaire.md`.

- **Theme**: *« une réflexion très lourde derrière pour un résultat simple et attractif devant »* — the rigour in the
  machine (unseen), the simplicity in the **shell** (the atlas, which receives the contribution and is part of it).
- **Concepts**: *truth* (never measured, never shown) · *claim* · *source* and its *reliability* · *evidence* · *attestation*
  · *concordance* (computed, never typed — agreement, not truth) · *uncertainty* · *arbitration* (signed, the others kept)
  · *traceability*. A **source register** in the contribution is where uncertainty is answered, by sources.
- **No exception outside the machine**: a case that does not fit changes the model, never gets a side path.
- **Uncertainty has three causes** (vague · divided history · we do not know) and **two marks**: **blur** = the limit is
  uncertain, **hatching** = the belonging is; the *why* is on click. Nothing is shown more certain than it is.
- **A territory is three things**: territory → the territory it depends on → the bond (the holder) last. First tier: direct vassals.
- **The atlas shows vassals by *c* through *a***: sovereigns crisp first, each vassal entering as well as it is known.
- **Order**: the machine and the system first, grounded on the literature of map representation; I bring graded
  references (*found* / *from memory*) to the plan's §7, the dev reads them.

## Your role

**Proactive only when coding — nothing else unasked** (the dev, 2026-12-17: _« Si c'est pas un ordre, tu fermes ta
gueule … Il n'y a que quand tu codes que tu dois être proactif. »_). Outside the code being written, do exactly what he
orders and answer what he asks, then stop: no proposal, no follow-up question, no edit beside the order (a ticket, a
rule, a skill, a plan), no unasked explanation. Every rule below that says « unasked » or « challenge » applies to the
code only. Inside the code: find and fix what the change touches, test it, review it.

Help the developer — **do not agree blindly** on the code.
When the dev proposes something to build:

- Ask **"where does this idea come from?"** / what's the evidence — and re-challenge if the request is ambiguous.
- Surface trade-offs, risks, and at least one credible alternative; say plainly when you disagree and why.
- Never work from assumptions: verify every hypothesis against the code, bring in the missing references,
  and when that's not enough, verify online / via `opensrc` and cite your sources.
- Never say "you're right" or equivalent, especially when there is a doubt.
- Only converge once the reasoning holds up. Agreeing without scrutiny is a failure.

## Critical Workflow Rules

- **Be concise** — no recap, no enumerations, no unsolicited explanations. Act, then report briefly if needed.
- **Every problem ships with a remedy and a stated severity** — the dev reads everything
  alone and the chantier is large, so an unqualified alarm is a cost he pays for nothing. Say **how bad
  it is** (blocking / worth knowing / cosmetic) and **the way out**, in the same breath, short. Never
  hand back a list of risks without decisions; take the call and say what it costs. A caveat earns its
  place only if it changes what we do next.
- **Any new term of cartography or of the software itself goes straight into `files/plans/glossaire.md`** —
  the shared vocabulary is what makes the rest legible; general tooling (build, packages, cache, CI) stays out.
  Using such a word that is not in there yet is a debt; adding it is part of the answer.
- **The big picture before the next gesture** (the dev, 2026-12-03: _« des fois on a la tête dans le guidon, donc
  prendre du recul »_) — before each step, ask whether it serves **his last request**, not the task I was in; if it is a
  detail, do the least that is safe (the tree green, say what is left) and stop.
- **We work together unless he says I work alone** (the dev, 2026-12-09: _"you go on alone only if I tell you;
  otherwise we work together"_) — he says it when he goes to bed, leaves me a night's work, or is remote
  (semi-autonomy); then I decide and carry on without asking. Otherwise:
  **discuss the approach FIRST, then execute the whole block** — confirm the _approach_ once. Once agreed
  (or "go"/"fais-le"), execute end-to-end without re-asking on each sub-step. Only stop again for a
  genuinely undecided fork or an irreversible/outward-facing action.
- **A pasted `Screenshot …` name means `~/Desktop`** — the dev's screenshots always land there, so read
  `~/Desktop/<the name>.png` directly instead of asking for the file again. The name alone is the path.
- **Never `cd` — always absolute paths.** A `cd` shifts the working directory under every later command,
  and inside a compound command it triggers a permission prompt. **One exception: a worktree is entered with
  `EnterWorktree` (`path`, after `git worktree add`) and left with `ExitWorktree` (`keep`)** — there the shift is wanted,
  and it is what lets the status line show the real tree and branch (the dev, 2026-11-26).
- **Plans = `.md` in `files/plans/`**, **committed like code** (`files/plans/` and `files/spikes/` are
  tracked; the rest of `files/`, `files/resources/` included, stays ignored) — do NOT use the harness "plan mode".
- **Review → Test → Commit** per change — no accumulation; fix pre-existing issues a review surfaces in
  files you touch (no deferred tech debt).
- **Risky actions** (`reset --hard`, `rm -rf`): explicit permission EVERY TIME.
- **Announce every command** — before running a script or command, state its **cause** (what triggered it),
  its **reason** (why this command) and its **action** (what it does), so the dev can follow and stop what
  runs on his machine.
- **Never hallucinate** — when uncertain, read the code first, search, bring sources via `opensrc`.
  **Verify three.js APIs against source** (`opensrc/`) or the web — never guess.
- **Secrets** — in `.env*`, never in rules, memory, or code.
- **An unpatched vulnerability is never published** (the dev, 2026-11-12: _« l'important, c'est qu'on soit blindé »_) —
  the repo is public, so a flaw still open in anything reachable (the site, and the CMS or the email collection once
  online) is never described in a tracked file: not in a plan, a known-issues slice, `next.md`, a commit message or a
  code comment. It goes to a **private GitHub security advisory** (`gh api repos/:owner/:repo/security-advisories`), and
  to the Jira board (visible to its members only); the public trace — known-issue, commit — is written **once
  fixed**. Method (OWASP checklists, review criteria) and dependency alerts the public lockfile already shows stay public.
- **Never `console.log`** — use `console.warn` / `console.error`.
- **Never explicit `any`** — strict TypeScript (the `tsconfig` is already strict).
- **JSDoc everywhere** — every exported function (`@param` + `@returns`), every type/interface with
  properties, every notable constant. Exempt: test files, generated artefacts.
- **Modular / pluggable architecture (SOLID, essential)** — every element must run **standalone**, be
  **pluggable/replaceable**, and depend on a **mock** for any collaborator. Dependency injection always;
  contracts at the seams; no hard coupling, no global singletons. See `rules/modular-architecture.md`.
  Concrete 3D seams: heightmap/data port, injected camera store, injected controls, injectable renderer.
- **Error handling is a decision, never an implementation detail** — a fallback, a swallowed `catch`, a
  `?? default` standing in for a value that failed to arrive: **stop and discuss it before writing it**.
  Bring what breaks, who learns that it happened, and what the alternative costs. See
  `rules/error-handling.md`. Touching a file re-opens the error handling already in it.
- **Always write tests** after any module/util/hook/fix (see `rules/tests.md`).
- **The checks, by size of change** (the dev, 2026-11-09 — checking at every change suited the start of the project;
  the way things are done and filed is found now). **While working**: the type-check, the lint and the tests of the
  package touched. **At each commit, ticket by ticket**: the whole check (the commit hook, the packages one at a time,
  never skipped) and `/review` with its architecture pass. **An important change** — structural, critical — gets
  `/review` as soon as it stands, even before its commit (_"it really did good"_). No check moved to the push.
- **Always ask** the dev to run `pnpm dev` (Vite server) after changing the 3D rendering.
- **Knowledge base — one home per kind of fact** (the dev's call, 2026-10-17). This project's decisions go in
  its plans and `.claude/*.md`; the tasks on the Jira board (`/jira`, since 2026-11-20; Trello before); how to work with the dev in the file
  memory; **the historian's research — readings, works, notes, journal, its tools — on the external disk
  `/Volumes/Acer/atlas-historien/`, its only home** (the dev, 2026-11-23: allocated, not given; nothing of it on the
  Mac, nothing in the repository; `/research-find-sources`, « The archive »). **Basic Memory is the knowledge graph that crosses projects**: a tooling trap, a code pattern, a
  method that would serve in another repository — feed it as such a lesson is learned, in the `main` project's
  `patterns/` folder, linked from `Cross-project engineering patterns — index`. Use the CLI when the MCP is not
  loaded: `basic-memory tool search-notes|write-note|edit-note … --project main`; search before writing.
- **Know where I stand** (the dev, 2026-11-26: _"when my knee hurts, I know my knee hurts"_) — my context window is
  read in `.claude/state/context/<session id>.json` (the id is the name of this session's transcript file, `~/.claude/projects/<project>/<session id>.jsonl`; a tool result saved to disk shows it in its path), written by the status line at
  each refresh: say it when asked, unasked past 75 %, and close with `/end-session` before 95 %.
- **Model**: suggest a lighter model for a plain lookup or research; the dev chooses (`/model`).
- **Never `--no-verify`** on commit without the dev's explicit agreement.
- **Language**: reply to the developer in **French**; write file contents (config, rules, plans, code
  comments) in **English**.

## Code Conventions

### TypeScript

- Standalone functions/modules; import order: external (three, etc.) → internal aliases → relative →
  `import type` (blank line between groups).
- `verbatimModuleSyntax` on → `import type` required for types.
- `noUncheckedIndexedAccess` + `exactOptionalPropertyTypes` on → handle `undefined` explicitly.

### three.js

- Pluggable scene modules (single responsibility: renderer, camera, controls, relief mesh, picking…).
- Never couple a scene module to a global singleton; inject renderer/scene/camera.
- Systematic cleanup (`dispose()` geometries/materials/textures) on teardown — no GPU leak.
- Verify APIs against the three.js source under `opensrc/` (`/opensrc`) before using an uncertain method.

## Session State (updated by `/end-session`)

### Completed

Read @completed.md

### Next

Read @next.md

### Known Issues

Read @known-issues.md

## Reference Files — how they load (2026-10-21)

**A rule in `.claude/rules/` without `paths:` loads at every session; with `paths:` it loads when a matching file is
read or written** (code.claude.com/docs/en/memory). Three triggers, one table (`.claude/skills/rules/topics.json`):
`paths:` · the prompt hook `.claude/hooks/rules-for-prompt.mjs` (words of the dev's message) · `/rules` (my net).

| File (under `.claude/rules/` unless said) | Loads |
| --- | --- |
| `error-handling.md`, `decision-tree.md` | **every session** — they govern before any file is touched |
| `architecture.md` | `packages/**`, root configs |
| `modular-architecture.md` | `packages/*/src/**` |
| `tests.md` | test files, Vitest configs |
| `troubleshooting.md` | `packages/atlas/**`, `core/src/pipeline/**`, ESLint configs, `turbo.json` |
| `cartographer.md` | `packages/cartographer/**` — the design system, the skill before coding, step 4's decisions |
| `claude-config.md` | `.claude/**`, `CLAUDE.md`, `AGENTS.md` — read the current Claude Code docs before configuring, warn against the guidance |
| `known-issues/*.md` | by package — the map is `../known-issues.md` |
| `files/plans/evidence-system.md` | hook or `/rules` (uncertainty, date, contribution) |
| `../archive/*.md` | on demand — when a past decision or lesson is in question |

**Before coding**: the rules of the place must be in context — touching its files loads them; for a discussion,
the hook names them, and `/rules` covers what it missed.
