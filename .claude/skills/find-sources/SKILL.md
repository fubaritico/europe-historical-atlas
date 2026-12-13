---
name: find-sources
description: Compulsory before ANY historical research, reading or check of a holder, a city, a region or a border — load it first, before opening a single page. Defines the historian's workflow: cartotheque macro-framing (cadre.tsv), top-down hierarchy, parallel research with 2–3 researchers/readers verified by source-auditor, and CMS entry.
metadata:
  author: europe-map
  version: '4.2'
---

# Find Sources — Historical Research Pipeline

> **Disposable work goes to `/Volumes/Acer/atlas-historien/TMP/`, then is deleted** (the dev, 2026-12-13): every
> temporary script, temporary data, trial run, test file — anything thrown away after use — is written under `TMP/`, in a
> folder named for the task, never in a workspace, the repository, the session's scratchpad or the Mac's disk; it is
> deleted as soon as the task is done. What can serve again is archived under a clear name in its home
> (`workspaces/<skill>/`, `atlas et livres/`, `cartes/cartotheque/`).

**Architecture:** `Historian (Main)` ➔ `2–3 Researchers / Readers` ⇄ `Source-Auditor` ➔ `Historian (CMS Entry)`

_(Agent Policy: The "no-agents" rule from 2026-12-09/10 applied ONLY to map collection (`CARTO-696`). Historical text research runs with **2 to 3 `source-researcher` / `book-reader` agents max**, always gated by **1 `source-auditor`**. Never spawn `zone-lead`, and never draw borders during research.)_

## Never (Non-Negotiable Rules)

- **Never validate a holder on Wikipedia or our own map:** Wikipedia is priming and bibliography extraction only. Every holder or chain link requires a `primary`, `scholarly`, or `historian-atlas` work read verbatim.
- **Never guess or use memory:** Every quote must be copied character-for-character from a saved file in `atlas et livres/livres/` or `ROOT/sources/`.
- **Never accept an unaudited report:** Every researcher/reader JSON must pass `audit_lot.py` and receive `AUDIT PASS` from `source-auditor` before `build_saisie.py`.
- **Never create an unverified enclave:** If a town's supreme polity QID (`topPolityQid`) contradicts `expectedMacroQid` from `cadre.tsv`, flag `borderConflict: true` and require **two independent scholarly/primary witnesses**; otherwise keep it as a divergence for arbitration.
- **Never confuse `de facto` holding with `de jure` homage:** The map chain follows effective control (taxes, host, justice, investiture). Homage/tribute alone goes in `deJureSuzerain`.
- **Never ask the suzerain of a person — ask of each title:** Study each title's hierarchy separately up to the supreme sovereign.
- **Never override the calendar:** When two holders share `YEAR`, the map shows the one who held the territory for the longer part of `YEAR`.
- **Everything a research makes lives in `/Volumes/Acer/atlas-historien/workspaces/find-sources/<year>/<zone>/`** (the dev, 2026-12-13), its `LISEZ-MOI.md` saying what this skill does and how. **At its end, keep and name what can serve again, delete the rest** (step 18). Never enter data while `region_gate.py` refuses.
- **Never carry on without the disk or the oracle** (the dev, 2026-12-10): no degraded mode, no `grep` instead. When `preflight.py`, `prepare.py` or an agent reports `ORACLE HORS SERVICE` or `DISQUE ABSENT`, **everything stops**, running agents included, and the dev is told at once: the script's macOS notification, and `PushNotification` from this session (« Recherche arrêtée : oracle hors service — <cause> »). Resume only when `oracle_status.py` exits 0.

## The Run — Checklist (Copy and Tick in Order)

**Setup & Cartotheque Macro-Frame (Historian on Main)**

- [ ] R. Load `references/` **only when triggered** (do not bulk-read at start):
  - Zone already has sheets in base ➔ `references/region-already-researched.md`
  - Unreachable book / climbing needed ➔ `references/ladder.md`
  - BnF / JSTOR / Gallica login needed ➔ `references/reading-accounts.md`
  - Paper atlas to scan ➔ `references/scanning.md`
  - Full step details needed ➔ `references/run-in-detail.md`, `archive.md`, `agents-and-loop.md`
- [ ] 0. Run `python3 -I .claude/skills/bulk-entry/scripts/preflight.py` (exit 0). Check base read, Chrome session (BnF proxy / Gallica — if blocked, stop and output **CONNEXION IMPOSSIBLE**), read `/Volumes/Acer/atlas-historien/atlas et livres/livres/index.md` and `<year>/<zone>/fiche.md`. Run `archive.py open`. If sheets already exist in the zone, run `count_sheets.py <year> <west> <south> <east> <north>`.
- [ ] 1. Create `/Volumes/Acer/atlas-historien/workspaces/find-sources/<year>/<zone>/resultats/note-de-region.md`.
- [ ] 2. Ask once: _« Tes axes et tes références pour <zone> <year> ? (rien : je pars sans) »_. Save any given material in `donne/` and log via `research_log.py say`.
- [ ] 3. Run `prepare.py <year> <zone>`.
- [ ] 4. **1a — Baseline Knowledge & 10-Year Context:** Update `<year>/evidents.md` (major actors, capitals, traps — alarm only). Write the 10-year pre-date chronology (`year - 10` to `year`) in `note-de-region.md` (date, place, actors, work, page).
- [ ] 5. **1b — Open `cartotheque/<year>/<zone>/` & Write `cadre.tsv` (Mandatory before research, no drawing):**
  - Inspect every collected map in `/Volumes/Acer/atlas-historien/cartes/cartotheque/<year>/<zone>/` (and `cartes-sommaire.md` if supplementary plates exist).
  - Write the **Macro-Frame Table** (`Tableau du cadre`) in `note-de-region.md` AND write `/Volumes/Acer/atlas-historien/workspaces/find-sources/<year>/<zone>/resultats/cadre.tsv` with columns `polity_qid`, `polity_name`, `regions_or_districts`, `source_maps` (top-level Empires, Kingdoms, Grand Duchies shown on academic maps). Do NOT draw in the Cartographer.
  - **The sovereign expected for each place**, when a map has been laid over the places (`/draw-from-plate`, `projeter.py` with « confrontation »): `projeter.py` writes it straight to `resultats/souverain-attendu-par-lieu-d-apres-les-cartes.tsv` of this research (the spec's `souverain_attendu`; columns `lieu`, `expectedMacroQid`, `expectedMacroPolity`, the distance to the border, `lieu_id`) — never to `workspaces/draw-from-plate/` (the dev, 2026-12-13). `cadre.tsv` names it in `regions_or_districts`. **It is the check of the top of every chain**: a place whose chain in the CMS ends at another sovereign is suspect and read again — a control read on a map, never a proof. 1400: `france-cadre/` (France) and `iberie-sans-etat/` (Iberia).
- [ ] 6. **1c — Wikipedia & Commons:** Run `follow_links.py` on main regional pages for additional maps and cited works; log any new map in `cartotheque/` / `cartes-sommaire.md`.
- [ ] 7. **Tag Lots with Macro-Frame:** Split the zone's territories/towns into **2 or 3 coherent lots** (`ROOT/lots/<LOT>.json`, each a dict `{"lot": "<LOT>", "places": [{"qid", "name", "region", ...}]}` — any other form is refused by `cadre.py` and `build_saisie.py`) and run `python3 -I .claude/skills/bulk-entry/scripts/cadre.py <year> <zone>` so every town receives its `expectedMacroQid` and `expectedMacroPolity` (must exit 0).

**Parallel Research & Audit Loop (`2–3 Researchers/Readers` ⇄ `Source-Auditor`)**

- [ ] 8. Spawn `source-auditor` first to get its `AUDITOR_ID` (it waits idle until a researcher sends its report via `SendMessage`).
- [ ] 9. Spawn **2–3 `source-researcher` agents** (passing `YEAR`, `ROOT`, `LOT`, `REGION`, and `AUDITOR_ID`). Researchers climb the complete hierarchical chain (`City → Lord → ... → Sovereign`), record `topPolityQid` on each district, verify quotes verbatim via `build.py`, and send `ROOT/reports/<LOT>.json` to `source-auditor`.
- [ ] 10. **Audit & Second Pass:** `source-auditor` runs `audit_lot.py` and checks verbatim quotes, existence witnesses, source authority, chain completeness up to the supreme sovereign, `de facto` vs `de jure` separation, and `expectedMacroQid` enclave conflicts, sending `REJECT` back to the researcher until `AUDIT PASS`.
- [ ] 10b. **No « nothing read » while a work names the town** (the dev, 2026-12-10: _"it is the fifteenth century — it is impossible to find nothing"_): run `python3 -I .claude/skills/bulk-entry/scripts/rien_lu_check.py <year> <zone>` — for every town left without a holder it asks the oracle which filed works name it, and refuses the town until each one is in its `checkedWorks` (`{"work": <folder>, "why": <what it says, or why it does not answer — a homonym, a later date>}`). A refused town goes back to its researcher. **A researcher is never told to stop an unfinished lot**: one that reaches its turn limit is resumed to go on reading (on 2026-12-10 I ordered two to write their report at once, and 33 towns came back « nothing read »); lots stay small, about ten towns.
- [ ] 11. For open-access books queued in `ROOT/a-lire.jsonl`, spawn `book-reader` agents (with `AUDITOR_ID`). For BnF, JSTOR, or Gallica items, read directly in the dev's Chrome.
- [ ] 12. **The dev's choices are made in the report, never in a page of text** (the dev, 2026-12-10: _"do you think I want a slab of text?"_): no `besoin-de-toi.md`. `rapport_html.py` marks « Choix du dev nécessaire » on every city where the books contradict the drawn map, the city lies near its border, or nothing was read, with the action in one sentence and buttons he ticks; the cities where books and map agree against the base are corrected without asking. Out of the research, a case the report cannot carry is still said **J'AI BESOIN DE TOI**, one simple question.

**Gate, Entry & Teardown (Historian on Main)**

- [ ] 13. Build `resultats/saisie.json` via `build_saisie.py` (which re-runs `audit_lot.py` directly on every report). **A place that did not exist yet at the date is removed** (the dev, 2026-12-10): a work read says it was founded later (`existedAtYear: not-yet` — Mancha Real, founded under Charles V, sheet of 1400) → its sheet of that year goes to the bin (`trash`, action `supprimer`), never kept, never emptied; the place itself stays when a sheet of another year cites it.
- [ ] 13b. Run `python3 -I .claude/skills/bulk-entry/scripts/rapport_html.py <year> <zone>` and `open` the page it writes (`resultats/rapport.html`) — scripted, never written by hand. **What the dev sees** (2026-12-10): on top, the counts (choices to make, corrected by the books, already right, to the bin); then **one card a city** — a table of its three sources (1. the books, 2. the base — `cmsChain`, climbed by `build_saisie.py` — 3. the drawn map), a column a source, a row a level (holder, those above him, the sovereign coloured by its state); beside it a mini-map of the drawn map with the city dotted in red (`resultats/carte-dessinee.json` names the Cartographer's `polities.json` and `registry.json`; `build_saisie.py` keeps each city's `lon`, `lat`); below the table the action, his options as buttons, why nothing was read, the quotations folded; then the frame, the audits, the books to read. **He answers with the bar at the bottom**: « Copier mes choix » (pasted to me) or « Télécharger » (`choix-<zone>-<year>.json` in his Downloads); his ticks stay in his browser between two openings. Apply each choice, then rebuild the report.
- [ ] 13c. **The two guards, on the entry file, before the gate** (the dev's go of 2026-12-10, after Porto was entered under the bishop of Urgell and ten villages under Barcelona by « zone of influence »): `outils/py .claude/skills/bulk-entry/scripts/garde_titre.py <the cms:batch file>` refuses a sheet whose holder's QID is not its title's territory; `outils/py .claude/skills/bulk-entry/scripts/garde_influence.py <the cms:batch file>` refuses a deduction by zone of influence from a model sheet that is itself wrong or whose chain is not proven. Both exit 1 naming each sheet: nothing is written until both pass. `garde_titre.py` checks only the sheets the file creates: after an `ecrire` that updates sheets, run it once more with `--base --year <year>`. **A title is never chosen on the first letters of a name**: a holder with no title found is refused and said, never matched to a look-alike district.
- [ ] 14. Run `python3 -I .claude/skills/bulk-entry/scripts/reporter_tentatives.py <year> <zone> --write` (the agents' own logs carried into the register — never asked of the agents, the dev 2026-12-10: « ils font un truc et ils le font bien »), then the channels the agents do not search (archive.org, Wikipedia's bibliographies, the BnF, JSTOR, Gallica, the atlases on disk) by the historian, then `python3 -I .claude/skills/bulk-entry/scripts/region_gate.py <year> <zone>`. Do not enter anything until it returns `OK`.
- [ ] 15. Invoke `/enter-in-cms` (`pnpm cms:batch`), then run `check_dropped.py <year> <zone>` and `pnpm cities:alerts --map <year>`.
- [ ] 16. Run `archive.py work / read / given / close`.
- [ ] 17. Re-index the oracle: `node oracle/src/cli.ts index build` (Node 24), then `embed` detached.
- [ ] 18. **Tidy — keep and name what can serve again, delete what no longer serves** (the dev, 2026-12-13: 24 GB of `travail/` were left on his disk because the question « may I empty it? » was only ever written in the journal). What serves again goes to its home **under a name that says what it is**: a book to `atlas et livres/livres/` (`archive.py work`), a map to the cartothèque (`/archive-map-sources`), the research's own results in `resultats/`; a file a CMS source cites (`meta.path`) is moved there first and its source updated. **Then `travail/` is deleted** — nothing is kept « until his word ». `inventory.py` must then list nothing left; say in one line what was kept, where, and what was deleted.
