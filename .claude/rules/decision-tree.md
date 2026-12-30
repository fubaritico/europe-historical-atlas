# Rules — Decision tree, before acting

> Before writing a file, check whether a skill below produces it; if one does, use it — it carries conventions a
> hand-written file would miss.

## Skill triggers

| I'm about to...                                                                                              | Invoke                     |
| ------------------------------------------------------------------------------------------------------------ | -------------------------- |
| **Write code a scenario governs**                                                                            | **`/scenarii-to-code`**    |
| Write tests                                                                                                  | `/test`                    |
| Review code (after a set of changes)                                                                         | `/review`                  |
| Commit                                                                                                       | `/commit`                  |
| Propose a commit message only                                                                                | `/message-commit`          |
| Create a new skill                                                                                           | `/create-skill`            |
| Fetch a dependency's source                                                                                  | `/opensrc`                 |
| Feed / query the knowledge base                                                                              | `basic-memory tool …`      |
| Start a work session                                                                                         | `/start-session`           |
| End a work session                                                                                           | `/end-session`             |
| Answer "how long / since when"                                                                               | `/timeline`                |
| Fetch the SonarCloud report                                                                                  | `/sonar`                   |
| Check or bump the dependencies' versions                                                                     | `/repo-version-manager`    |
| Track a task — a ticket, its status, its epic, who holds it                                                  | `/jira`                    |
| Log a source used to draw a year, and its mention                                                            | `/research-create-data-mention`     |
| **Check the external drive (Acer) against its model** — at every start and end of a session as the historian, and whenever he says « le disque », « l'arbo », « c'est rangé ? » | **`/research-manage-external-drive`** |
| **File a map or an atlas in the cartothèque** — download, a file or a Commons link he gives, « range la carte » — and enter it in the CMS as a source « Carte » | **`/research-archive-map-sources`** |
| **Research, read or check anything historical** — a holder, a city, a region, a border — **before any page is opened, Wikipedia included** | **`/research-find-sources`** |
| **Research a year before feudalism (500–700)** — the peoples, their royalties, kings and capitals, the limits between territories, the drawing plan; « la chasse aux noms », « les peuples », « les limites », « plan de dessin » | **`/research-peoples-and-territories`** (with `/research-find-sources`) |
| **Correct a year already in base** — « corrige 1100 », « rattrapage », « reprends la base »: the correction mode, `bilan_base.py` ➔ `chasse_zone.py` ➔ `build_saisie.py` ➔ `cms:batch` (`references/region-already-researched.md`). Not `rattrapage.py`: that one enters the places a research found and the base lacks (`/research-bulk-entry`) | **`/research-find-sources`** |
| Enter the research in the CMS (after `/research-find-sources`)                                                        | `/research-enter-in-cms`            |
| **Enter a whole region or a pool of a year at scale** (more than ~50 places, agents; after `/research-find-sources`)  | **`/research-bulk-entry`**          |
| Reason about a subject whose rules are not loaded                                                            | `/rules`                   |
| **Make an event icon, or change how one looks** — its 3D model or its flat drawing                           | **`/make-event-icon`**     |
| **Make a glyph for a button of the Cartographer** — an 18 × 18 `.svg` (a gear, a bin…), drawn on a grid, made by script | **`/create-icon`** |
| Write or review a Cartographer component                                                                     | `/react-canvas-and-panels` |
| **Write or change a component of the atlas's interface** — its story (Playground, Showcase) and the screen   | **`/story`**               |
| **A variant of the atlas's window frame** — a new box, a corner, a top motif, Claude Design's pieces, the joins | **`/ui-atlas-frame-variant`** |
| **The atlas's typography** — a text style, a role, Claude Design's fonts and sizes                           | **`/ui-atlas-extract-typography`** |
| **A button of the atlas's interface** — round or long, its ring, its side pieces, `Button` or `IconButton`   | **`/ui-atlas-buttons`**    |
| **Draw or retouch a map in the Cartographer** — « dessine », « retouche », move a border, a territory, a vassal | **`/cartographer-draw`**    |
| **Draw a whole year's map from existing maps, or redo a part of it the dev disputes** — general maps first, a detailed one where he disputes | **`/cartographer-draw-year-from-maps`** |
| Copy a plate of a historical atlas into the Cartographer (then `/cartographer-draw`)                          | `/cartographer-draw-from-plate`         |
| **Clean a year's map** — gaps, overlaps, borders not sharing their points, unclaimed land (after a drawing, before the chain) | **`/cartographer-clean-map`** |
| Write or review a Zustand store, slice, selector or subscription                                             | `/zustand-react-pattern`   |
| Audit the whole codebase's security (OWASP Top 10)                                                           | `/audit-owasp`             |
| **Measure what a step costs, optimise it with the other sessions, report the gain** (end of a zone or ticket) | **`/auto-improve`**        |

## Skills to create (as we go)

- Generate a pluggable scene module (standalone renderer/mesh/light + mock).

## Pre-flight — BEFORE writing code

1. Confirm the approach with the dev — unless he said I work alone (a night's work, him remote or in bed: `CLAUDE.md`).
2. The rules of the place must be loaded: touching its files loads them; for a discussion the prompt hook names
   them, and `/rules` covers what it missed.
3. Check if a skill handles the task (table above).
4. If yes → use the skill, do not write manually.
5. If no → write the code following the patterns, then `pnpm type-check && pnpm lint && pnpm test` + `/review`.

## Rule

**Never write a file that a skill can generate.** A module is never "done" without its tests
(`/test`, 5-level policy — see `tests.md`).
