# The skills' quality system

> The dev, 2026-12-22: _« Moi, je veux un système. Dans le système, tu vas intégrer les règles d'Anthropic, tu vas
> intégrer ref, tu vas intégrer les outils de style et tout. Si tu as beaucoup de bruit au début, bah, tu traites tout
> […] chaque skill doit avoir des tests […] que ça lise l'objet de la skill et que ça vérifie que le code, il fait bien
> ce qui est dans l'objet de la skill. C'est un résultat attendu. »_

## 1. Why

The skills are code that writes the dev's base and draws his maps, and nothing checks it:

| measured on 2026-12-22 | |
| --- | --- |
| skills / skills with scripts | 43 / 15 |
| scripts (`.py`, `.mjs`, `.sh`, `.ts`, tests aside) | 165 — 49 in `research-bulk-entry`, 41 in `cartographer-draw-from-plate` |
| scripts with a test file | 62 |
| tests run by the commit hook or the CI | 0 |
| scripts reviewed by `/review` | 0 (its filter is `*.{ts,tsx,js,mjs,css,json,html}`) |
| `ruff` findings (bugs, robustness, style) | 977 — one certain crash (`compose.py`, `step` read before assignment) |
| scripts with an absolute path of the Mac or of the Acer disk written in | 83 |
| `claude plugin validate .claude --strict` | passes |

And the text and the code drift apart: the prompt audit of the same day found steps cited that no longer exist, a
sentence broken by a wording replacement, and a rule (« no rule refuses a research ») that a script contradicts
(`rien_lu_check.py` refuses towns).

## 2. The system — one command, `pnpm skills:check`, at every commit touching `.claude/skills/**` and in the CI

Five checks, the cheapest first; the command fails on the first that fails and names what to fix.

### 2.1 Structure — the spec and Claude Code

- `claude plugin validate .claude --strict` (Claude Code's own validator of skills, agents and commands).
- `skills-ref validate` (the Agent Skills reference validator, agentskills.io) on every skill: name, frontmatter,
  naming rules. Our frontmatter fields Claude Code knows but the spec does not (`when_to_use`, `argument-hint`,
  `allowed-tools`, `disable-model-invocation`) are listed once, in the checker, as accepted.

### 2.2 Anthropic's checklist, mechanised (`scripts/skills/check.mjs`)

From « Skill authoring best practices » (platform.claude.com) — every point a script can decide:

- `SKILL.md` under 500 lines; a reference file over 100 lines opens with a table of contents;
- references one level deep from `SKILL.md`; forward slashes in paths;
- every file a skill names exists: its scripts, its references, another skill's scripts, a `/skill` it calls, a
  `pnpm <script>` (looked up in the `package.json` files), a « step N » of another skill (looked up in its checklist);
- every script of `scripts/` is named by some `SKILL.md` (no orphan);
- the dependencies a script imports are listed in `.claude/skills/requirements.txt`;
- no absolute path of the Mac or of the disk in a script: paths come from arguments or from one module,
  `.claude/skills/_lib/places.py` (the disk's root from `ATLAS_HISTORIEN`, the repository from the script's place) — the
  condition of testing a script on a fixture;
- one term per notion: the glossary's words (`files/plans/glossaire.md`) and the dev's words (« sous l'autorité de »,
  « la liste des territoires déjà recherchés pour l'année ») — a list of retired terms (« titre » where a territory is
  meant, « période de dépendance », « relevé de l'année ») is refused in `SKILL.md` text.

A script that loads one of the historian's own tools from the disk (`cartes/cartotheque/_outils/commun.py`, loaded by
`research-archive-map-sources/scripts/ajouter_commons.py`) keeps it there — the disk is the one home of his tools
(CLAUDE.md, « Knowledge base ») — and is tested on the Mac only.

### 2.3 Style and robustness — `ruff`, pinned, through `uvx`

`ruff.toml` at the root, `target-version = "py39"` (the Mac's Python), on `.claude/skills/**/*.py`: `E`, `W`, `F`, `I`,
`B`, `BLE`, `S` (bandit's rules), `PL`, `RET`, `SIM`, `UP`, `FA` (refuses `X | None` without
`from __future__ import annotations`, the trap of 2026-12-10), `T20` off (the scripts print by design), and
`ruff format`. `PTH` (pathlib rather than `os.path`) is off, the dev's call of 2026-12-22: the same behaviour, and
1 800 rewrites that turn strings into `Path` objects for no gain. 4 933 findings to treat on that day. **Everything is treated at once** (the dev's call): no baseline, no exemption list kept; a rule turned
off is turned off for the whole code base, with its reason in `ruff.toml`.

### 2.4 Unit tests — every script, the five levels (`rules/tests.md`)

`<script>.test.py` beside each script, `unittest` (no dependency), the five levels; the disk and the base are never
touched: a fixture under `tests/fixtures/`, a copy of `cms.db` built by the test. Run by
`python3 -I -m unittest discover` per skill.

### 2.5 The object test — the code does what the skill says (`tests/objet.json`)

Each skill with scripts carries `tests/objet.json`: its expected results, each tied to the sentence of `SKILL.md` it
proves.

```json
{
  "cases": [
    {
      "claim": "Exit 1: questions left without an answer, the report written all the same with what was read",
      "run": ["chasse.py", "etat", "500", "gaule", "G1"],
      "fixture": "tests/fixtures/chasse-sans-reponse/",
      "expect": { "exit": 1, "files": ["travail/reports/G1-chasse.json"], "stdout": "sans réponse" }
    }
  ]
}
```

The runner (`scripts/skills/objet.mjs`):

1. **the claim is read in `SKILL.md`**, word for word — a skill whose text changed fails until its case is updated,
   so the text and the code cannot drift apart again;
2. **the case is run** on a temporary copy of its fixture, the disk's root pointed at it (`ATLAS_HISTORIEN`); its exit
   code, its output and the files it writes are compared with `expect`;
3. **the object is covered**: every sentence of `SKILL.md` that promises a behaviour — an exit code, « refuses »,
   « writes », « never », « always », a guard — is listed with the case that proves it, or « non couvert ». A skill
   with scripts and no case fails; an uncovered promise is reported.

A skill with no script (prose alone, 28 of them) has no object to run: its object is judged by the review (2.6) and,
for the ones that write the base, by `claude plugin eval` (2.7).

### 2.6 The review — a fifth reviewer, `review-skill-coherence`

`/review` takes `.claude/skills/**` in its scope (its filter gains `*.py`, `*.sh`, `SKILL.md`, `references/*.md`) and a
fifth agent reads each changed script **with its `SKILL.md`**: the contract (arguments, exit codes, files), the dev's
decisions written in the skill against what the code applies, the chain from one script to the next down to the CMS's
real fields, idempotence, resumption, locks, a base opened read-only, constants justified, errors solved rather than
deferred (« solve, don't punt »). `/review skill <name>` reads a whole skill. The same criteria are copied into
`.github/instructions/skills.instructions.md` (`applyTo: ".claude/skills/**"`) for Copilot, as `/review`'s rule of
2026-12-18 says.

### 2.7 Behaviour evals — `claude plugin eval` (later, on the dev's go: each run is paid)

For the skills that write the base (`research-enter-in-cms`, `research-bulk-entry`) and draw (`cartographer-draw`):
three cases each, as Anthropic advises, run with and without the skill. Needs a plugin manifest under
`.claude/skills/`.

## 3. The order

| # | what | done when |
| --- | --- | --- |
| 1 | `ruff.toml`, `requirements.txt`, `pnpm skills:check`, the commit hook and a CI job | the command runs, red |
| 2 | `check.mjs` (2.1–2.2) and its tests | every finding listed |
| 3 | `_lib/places.py`; the 83 absolute paths moved to it | `check.mjs` green on paths |
| 4 | the ruff findings treated, skill by skill, `research-bulk-entry` first | `ruff check` and `ruff format --check` green |
| 5 | the unit tests, script by script, the same order | every script has its `.test.py`, green |
| 6 | `objet.mjs` and the `objet.json` of each skill with scripts | every promise covered or said « non couvert » |
| 7 | the fifth reviewer, `/review skill`, Copilot's instructions | a review of `research-bulk-entry` reported |
| 8 | `claude plugin eval`, on his go | three cases a skill, green |

The epic is REPO-786. Steps 1 to 3 are REPO-787; 4 and 5 one ticket a skill with scripts (15); 6, 7 and 8 one ticket each.

## 4. Sources

- Anthropic, « Skill authoring best practices »: https://platform.claude.com/docs/en/agents-and-tools/agent-skills/best-practices.md
- Anthropic, « Lessons from building Claude Code: how we use skills »: https://claude.com/blog/lessons-from-building-claude-code-how-we-use-skills
- Claude Code, skills: https://code.claude.com/docs/en/skills.md; plugin validate: https://code.claude.com/docs/en/plugins/cli-reference.md; plugin eval: https://code.claude.com/docs/en/plugin-evals.md
- Agent Skills specification and `skills-ref`: https://agentskills.io/specification.md, https://pypi.org/project/skills-ref/
- Ruff: https://github.com/astral-sh/ruff
- Copilot's path-scoped instructions: https://github.blog/changelog/2025-09-03-copilot-code-review-path-scoped-custom-instruction-file-support
