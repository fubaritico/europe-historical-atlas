---
name: review
description: Multi-agent code review (security, architecture, quality, accessibility) of the uncommitted changes and their blast radius; JSON findings, verified before reporting, up to three fix rounds. Use after every change that passes the type-check, lint and test gate, before /commit, or when asked to review or check code.
---

# Review — Multi-Agent Code Reviewer

Orchestrates 4 parallel domain-expert subagents to review changed files against project rules.
Produces a structured JSON report with findings sorted by severity.

## Prerequisites

- The touched package's type-check, lint and tests must pass before triggering review. If any fail, fix them first — the reviewer assumes clean static analysis.

## Execution Flow

### Step 1 — Scope Detection

Determine which files to review (priority order):

1. User-specified files/directories
2. Uncommitted changes — the usual case, since review comes before commit on `main`: `git diff --name-only HEAD`
   plus the untracked files of `git status --porcelain`
3. Off `main`, the branch: `git diff --name-only main...HEAD`
4. Only if the tree is clean: the last commit (`git diff --name-only HEAD~1`)

Filter to: `*.{ts,tsx}`, `*.{js,mjs}`, `*.css`, `*.json`, `*.html` (exclude `node_modules`, `build/`, `dist/`,
lock files, and archived config under `files/claude-archive/`).

**Then widen the scope to the blast radius.** The changed files are where the diff *is*, not where it
*bites* — the worst defects often sit in code the diff did not touch. Before
dispatching, list the state the diff reads or writes (module-level handles, params objects, shared grids,
dispatch tables) and add every file that touches that state to the scope. Tell the agents which files are
the diff and which are the radius, and instruct them to review both.

### Step 2 — Load Context

Read all files in scope. Reference guides per dimension live in `references/`:
`security.md`, `architecture.md`, `quality.md`, `accessibility.md`.

**Do not frame the problem for the agents.** A prompt that says what to look for gets back what it asked
for. State what changed and what the state touches; let each agent decide what matters in its dimension.
Every framing you add is a place the review cannot look.

### Step 3 — Dispatch 4 Parallel Custom Subagents

Launch all 4 **custom subagents** simultaneously using the Agent tool. Each is defined in
`.claude/agents/review/` with its own domain-specific system prompt. Pass each the list of files in
scope (paths + content). **Past ~15 files, split them**: several agents of a dimension, ≤15 files each, every file
named — an agent handed fifty reads one.

Subagents (by `name` / `agent_type`):

1. **`review-security`** — security vulnerabilities (XSS, injection, secrets, unvalidated input), plus the OWASP
   checklists of the categories the diff touches (`audit-owasp/references/`)
2. **`review-architecture`** — architecture rules (DI/seams, SOLID, GPU-leak, structure)
3. **`review-quality`** — code quality the lint cannot see (misleading JSDoc, dead code, untested branches)
4. **`review-accessibility`** — WCAG 2.1 AA on HTML overlays + canvas fallback/keyboard equivalence

Each subagent returns JSON only: an array of findings, or the `clean` object (`checked`, `verdict`) when it
has few or none. Schema: `references/schema.json`.
An empty array is a legitimate, welcome answer — see the shared protocol, `references/protocol.md`, which each agent reads first.

### Step 4 — Aggregate

Merge findings, grouped by severity. The verdict comes from what is left open, never from a computed number:
`ready` = nothing critical or high open; `needs-attention` = a high open; `needs-work` = a critical open — a
number computed from severities the agents chose would only look more precise than they are.

### Step 5 — Verify before reporting

Three checks, in this order — a review that ships a wrong finding costs more than one that finds nothing:

1. **`needs_verification: true`** → run the `verification_query` against `opensrc/` (authoritative —
   context7 can lag a version) or the web. Common cases: three.js API shape, deprecated methods, Vite HMR behaviour.
   If the usage turns out correct, discard the finding.
2. **Any finding carrying a computed figure** — a contrast ratio, a byte count, a complexity bound —
   **re-derive it yourself** from the `evidence` field — agents produce confident arithmetic.
3. **Any finding with a `suggestion`** — read `what_breaks_if_fixed_naively` and decide whether the
   remedy actually holds — **a right finding often comes with a wrong remedy**, one that can reintroduce the
   very bug the code exists to fix. Keep the finding, replace the remedy, and say
   plainly in the report that you did.

### Step 6 — Report to User

Present findings grouped by severity (critical first), then by category, followed by the
verdict. Say explicitly which findings you are **not** fixing and why — a finding left open by decision is
a different thing from one that was missed, and the report must not blur them.

### Step 7 — Fix Loop (max 3 iterations)

If verdict is NOT `ready`: fix `critical` then `high` findings, re-run only affected agents on modified
files, repeat up to 3 times total.

### Step 8 — Handle Remaining Violations

If violations remain after 3 iterations: present them and ask **store** (write to
`review-results/YYYY-MM-DD_HHmmss.json`) or **ignore**.

### Step 9 — What the review learns (proposed, never written alone)

> The dev's call, 2026-10-21: the review improves the project's rules **and its own criteria**, because the
> application grows and what suffices today will not later — **always in concert with him**. Adopted instead
> of a snippet that had the agent write folder `CLAUDE.md`s on its own: a rule drawn from code the dev has not
> tested yet is my choice filed as his decision.

For each **confirmed** finding, and for what the review got wrong, ask one question each:

1. **Would a rule have prevented this defect?**
   - Detectable mechanically → propose an **ESLint rule in `eslint-plugin-eha`**: it cannot be forgotten
     and costs no context.
   - Otherwise, **only if the same kind of defect already happened once** (grep `.claude/rules/known-issues/`
     and `.claude/rules/`) → propose **one line in the path-scoped rule** of its package. A rule drawn from a
     single case is how constraints get invented.
2. **Did the review's own criteria fall short?** Propose a change to `references/<dimension>.md` or to the
   agent's prompt in `.claude/agents/review/<dimension>.md` when:
   - a defect was found **outside** the agents (by verification, a test, the dev, the app) that a dimension
     should have seen — the criterion it lacked;
   - a dimension keeps returning findings discarded at Step 5 — the criterion that misleads it;
   - a kind of code now exists that no dimension covers (a shader, a data licence, a worker boundary) — a
     criterion, or a **fifth dimension**, named as such.
3. **What can go?** A text line that a lint rule now enforces is removed; a criterion no change has touched
   for long is named for removal. Adding without removing is how the auto-loaded context reached 126 KB.

**Copilot's review reads the same criteria, copied** (the dev, 2026-12-18): it cannot follow a link, so
`.github/copilot-instructions.md` and `.github/instructions/*.instructions.md` carry them. A change accepted here — a
criterion of `references/` or of an agent, a norm of a skill they copy (`react-canvas-and-panels`,
`zustand-react-pattern`, `story`, `rules/tests.md`) — is made there too, in the same commit; each file names its sources.

**Present it under the findings table** — `Proposition`, `Où` (lint rule / rule file / review criterion),
`Pourquoi` (the finding, and the earlier case when there is one), `Retire` (what goes, or nothing). **Nothing
is written before the dev says yes.** What he accepts ships in the same commit as the fix, and a new rule
file gets its topic in `.claude/skills/rules/topics.json`. No proposal is a legitimate answer — say so in one
line rather than inventing one.

## Output Format

The final JSON report follows `references/schema.json`.

## Integration

Triggered by the main agent after every code session that produces changes, immediately after
`pnpm type-check && pnpm lint && pnpm test` passes. Mandatory for new/modified modules, new significant
refactors, and any change to shared code (ports, utils). Optional (user decides) for config-only or
docs-only changes.

---

Give the developer the table of findings (critical, high, medium, low), with columns
`ID`, `Sév`, `Catégorie`, `Description`, `Statut`.

`Statut` must distinguish three outcomes, because they are not the same thing: **corrigé**,
**corrigé autrement** (the finding held, the proposed remedy did not — say what you did instead), and
**ouvert** (left open by decision — say whose decision and why). A finding silently absorbed into
"corrigé" when you actually did something else is how a review stops being trustworthy.

Where a finding was discarded on verification, say so too. A review that never discards anything is a
review that is not verifying.
