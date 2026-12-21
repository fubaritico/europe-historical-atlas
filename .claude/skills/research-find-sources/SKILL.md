---
name: research-find-sources
description: Compulsory before ANY historical research, reading or check of a holder, a city, a region or a border — load it first, before opening a single page. Defines the historian's workflow: the other historian session met and the zones split, the oracle kept alive, the maps compared city by city against the base, cartotheque macro-framing (cadre.tsv), parallel research with 2–3 researchers/readers verified by source-auditor, and CMS entry.
metadata:
  author: europe-map
  version: '5.0'
---

# Find Sources — Historical Research Pipeline

## The spirit — iterate: look, compare, read, again (the dev, 2026-12-13: _"take the power, we give it to you"_; _"put some flexibility in: iterate, compare, look, read"_)

The checklist below is a frame, not a cage. What drives a research is a loop, run as many times as it takes, without
waiting to be told:

- **Look** — the maps of the cartothèque that cover the date (`cartes/cartotheque/<century>/<country>/`, `…/europe/`),
  cut and enlarged on the zone (`outils/py` + PIL, in `TMP/<task>/`).
- **Compare** — the maps with one another and with the base, a row a city: `resultats/comparaison-des-cartes.md` (a
  column a map, the base, a verdict). Where they disagree is where to read; a map later than the date is said so (Commons
  « Europe en 500 » shows the Provence Ostrogothic: that is 508).
- **Read** — the works, on exactly those disagreements; each one handed to its researcher.
- **Again** — what the reading settles goes back in the table; what it opens (a new place, a new map, a cited work) is
  looked at, compared, read. Stop when the table no longer moves.

**With the other historian**: if one is running (`ListAgents`), share the zones (never the same place twice), the tables,
the warnings (a `cms:batch ecrire`, an export, an oracle `index build` — between two waves). Talk as often as useful.

**Nothing stops for a hitch that has a way round.** The oracle half down (`recall` fails, `search` answers) is not a stop:
go on with `search` and the books, retry `recall` later. Only the disk absent, or the whole oracle dead after a `start`, stops
a research. The oracle is kept up by whoever runs the research (`node oracle/src/cli.ts start` when it falls, a
`Monitor` to watch it); a researcher stopped by a hitch is relaunched, never left.

> **Disposable work goes to `/Volumes/Acer/atlas-historien/TMP/`, then is deleted** (the dev, 2026-12-13): every
> temporary script, temporary data, trial run, test file — anything thrown away after use — is written under `TMP/`, in a
> folder named for the task, never in a workspace, the repository, the session's scratchpad or the Mac's disk; it is
> deleted as soon as the task is done — `/Volumes/Acer/atlas-historien/outils/vider-tmp <task>`, the one deletion a session may run (a `rm -rf` is denied; the dev, 2026-12-14). What can serve again is archived under a clear name in its home
> (`workspaces/<skill>/`, `atlas et livres/`, `cartes/cartotheque/`).

**Architecture:** `Historian (Main)` ➔ `chasse.py`, one process per lot (a Python loop: strategist ⇄ oracle ⇄ reader ⇄ judge, round after round) ➔ `Historian (CMS Entry)`. Agents only for what a script cannot do: `book-reader` fetches and files a queued book; the historian reads BnF / JSTOR / Gallica in the dev's Chrome.

_(2026-12-15: the research loop is Python, `chasse.py`, no longer a team of agents messaging each other: the agents stopped when their turns ran out, and their chains stopped with them. 2–3 lots at once at most, one process each. Never a lead of leads: no agent spawns agents. Never draw borders during research.)_

## Never (Non-Negotiable Rules)

- **Never validate a holder on Wikipedia or our own map:** Wikipedia is priming and bibliography extraction only. Every holder or chain link requires a `primary`, `scholarly`, or `historian-atlas` work read verbatim.
- **Never guess or use memory:** Every quote must be copied character-for-character from a saved file in `atlas et livres/livres/` or `ROOT/sources/`.
- **No rule refuses a research** (the dev, 2026-12-21: « une recherche sur une chaîne hiérarchique peut être incomplète mais elle doit donner un résultat »): every report is audited (`audit_lot.py`) and judged (`juge_sens.py`), and their errors are **remarks** — kept on the answers, in the hunt's journal, and as internal notes under each town in `rapport.html` — never a refusal, never an « à décider ». A chain that stops before the sovereign stops at its last attested territory and is entered as it is. The one answer dropped: a quotation not found word for word in its book (it is not there).
- **The chain is the territories'; the persons are a bonus** (the dev, 2026-12-21): what the research asks is whether the place exists at the year and on which territory it depends, up to a sovereign. The holder and the nature of a bond (de facto, de jure, homage) are recorded when a work says them — they reinforce the link — and never refuse it; a homage or a tribute says a dependence, an alliance or a marriage none. A top the frame (`cadre.tsv`) does not list is kept as read, marked « hors cadre »: no second work is asked. The object passed from hand to hand: `files/plans/historian/research-object.md`.
- **Never ask the suzerain of a person — ask of each title:** Study each title's hierarchy separately up to the supreme sovereign.
- **Never override the calendar:** When two holders share `YEAR`, the map shows the one who held the territory for the longer part of `YEAR`.
- **Everything a research makes lives in `/Volumes/Acer/atlas-historien/workspaces/find-sources/<year>/<zone>/`** (the dev, 2026-12-13), its `LISEZ-MOI.md` saying what this skill does and how. **At its end, keep and name what can serve again, delete the rest** (step 18). Never enter data while `region_gate.py` refuses.
- **Never carry on without the disk or the whole oracle** (the dev, 2026-12-10; softened 2026-12-13, « de la souplesse »): no `grep` instead of the oracle. One oracle tool down while the other answers is a hitch, not a stop (« The spirit »): restart it, go on, relaunch any agent it stopped. When the disk is absent, or the whole oracle is still dead after a `start`, **everything stops**, running agents included, and the dev is told at once: the script's macOS notification, and `PushNotification` from this session (« Recherche arrêtée : oracle hors service — <cause> »). Resume only when `oracle_status.py` exits 0.

## The Run — Checklist (Copy and Tick in Order)

**Setup & Cartotheque Macro-Frame (Historian on Main)**

- [ ] R. Load `references/` **only when triggered** (do not bulk-read at start):
  - **Zone or year already in base — to correct it** (« corrige 1100 », « reprends la base ») ➔ the correction mode, `references/region-already-researched.md`: `bilan_base.py` ➔ `chasse_zone.py` ➔ `build_saisie.py` ➔ `/research-enter-in-cms` (`pnpm cms:batch`)
  - Unreachable book / climbing needed ➔ `references/ladder.md`
  - BnF / JSTOR / Gallica login needed ➔ `references/reading-accounts.md`
  - Paper atlas to scan ➔ `references/scanning.md`
  - Full step details needed ➔ `references/run-in-detail.md`, `archive.md`, `agents-and-loop.md`
- [ ] 0. Run `python3 -I .claude/skills/research-bulk-entry/scripts/preflight.py` (exit 0). Check base read, Chrome session (BnF proxy / Gallica — if blocked, stop and output **CONNEXION IMPOSSIBLE**), read `/Volumes/Acer/atlas-historien/atlas et livres/livres/index.md` and `<year>/<zone>/fiche.md`. Run `archive.py open`. **If the zone or the year is already in base, this is a correction** (2026-12-15): `python3 -I .claude/skills/research-bulk-entry/scripts/bilan_base.py <year> [--toutes]` (read-only) classes every sheet by its weakness and writes the lots in `<year>/correction/`, one power a lot; the frame of step 5 is still needed, in `<year>/correction/resultats/cadre.tsv`; steps 7–10 become `chasse_zone.py lancer <year> correction`; then steps 13–18 on the zone `correction` — the detail in `references/region-already-researched.md`. (`count_sheets.py <year> <west> <south> <east> <north>` still counts the sheets of a box.)
- [ ] 1. Create `/Volumes/Acer/atlas-historien/workspaces/find-sources/<year>/<zone>/resultats/note-de-region.md`.
- [ ] 2. Ask once: _« Tes axes et tes références pour <zone> <year> ? (rien : je pars sans) »_. Save any given material in `donne/` and log via `research_log.py say`.
- [ ] 3. Run `prepare.py <year> <zone>`.
- [ ] 4. **1a — Baseline Knowledge & 10-Year Context:** Update `<year>/evidents.md` (major actors, capitals, traps — alarm only). Write the 10-year pre-date chronology (`year - 10` to `year`) in `note-de-region.md` (date, place, actors, work, page).
- [ ] 5. **1b — Open `cartotheque/<year>/<zone>/` & Write `cadre.tsv` (Mandatory before research, no drawing):**
  - Inspect every collected map in `/Volumes/Acer/atlas-historien/cartes/cartotheque/<year>/<zone>/` (and `cartes-sommaire.md` if supplementary plates exist).
  - Write the **Macro-Frame Table** (`Tableau du cadre`) in `note-de-region.md` AND write `/Volumes/Acer/atlas-historien/workspaces/find-sources/<year>/<zone>/resultats/cadre.tsv` with columns `polity_qid`, `polity_name`, `regions_or_districts`, `source_maps` (top-level Empires, Kingdoms, Grand Duchies shown on academic maps). Do NOT draw in the Cartographer.
  - **The sovereign expected for each place**, when a map has been laid over the places (`/cartographer-draw-from-plate`, `projeter.py` with « confrontation »): `projeter.py` writes it straight to `resultats/souverain-attendu-par-lieu-d-apres-les-cartes.tsv` of this research (the spec's `souverain_attendu`; columns `lieu`, `expectedMacroQid`, `expectedMacroPolity`, the distance to the border, `lieu_id`) — never to `workspaces/draw-from-plate/` (the dev, 2026-12-13). `cadre.tsv` names it in `regions_or_districts`. **It is the check of the top of every chain**: a place whose chain in the CMS ends at another sovereign is suspect and read again — a control read on a map, never a proof. 1400: `france-cadre/` (France) and `iberie-sans-etat/` (Iberia).
- [ ] 6. **1c — Wikipedia & Commons:** Run `follow_links.py` on main regional pages for additional maps and cited works; log any new map in `cartotheque/` / `cartes-sommaire.md`.
- [ ] 7. **Tag Lots with Macro-Frame:** Split the zone's territories/towns into **2 or 3 coherent lots** (`ROOT/lots/<LOT>.json`, each a dict `{"lot": "<LOT>", "places": [{"qid", "name", "region", ...}]}` — any other form is refused by `cadre.py` and `build_saisie.py`) and run `python3 -I .claude/skills/research-bulk-entry/scripts/cadre.py <year> <zone>` so every town receives its `expectedMacroQid` and `expectedMacroPolity` (must exit 0).

**The Hunt (`chasse.py`, one process per lot, three at most; `chasse_zone.py` for many lots — never a team of agents)**

- [ ] 8. **Trial, no model, nothing written in the research:** `python3 -I .claude/skills/research-bulk-entry/scripts/chasse.py essai <year> <zone> <lot>` for each lot: what would be searched and read. A question with 0 passages is a short or ambiguous name: give its other names (Latin, old) in the lot's `note`.
- [ ] 9. **Launch the hunt, one process per lot, 2–3 at once, in the background:** many lots (a correction, a year): `python3 -I .claude/skills/research-bulk-entry/scripts/chasse_zone.py lancer <year> <zone>` (three at most, resumable, then the lots checked against each other); one lot: `python3 -I .claude/skills/research-bulk-entry/scripts/chasse.py lancer <year> <zone> <lot>` (`--tours 10`; territory mode before 800, feudal after). It reads, re-reads, follows the names and the works the notes cite, climbs every chain towards the frame (`cadre.tsv`), judges every answer (a remark kept on it, never a refusal), audits and judges its own report (its errors go to the journal) and always writes it. It resumes where it stopped. Exit 2 `ORACLE HORS SERVICE`, exit 3 `MODÈLE HORS SERVICE`: everything stops (the dev's rule of 2026-12-10). The dev follows `pnpm research-log`; where it stands: `chasse.py etat <year> <zone> <lot>`; one card per place (what is established, suspected, crossed out, bookmarked, the books to find, the chain so far): `travail/chasse/<lot>/fiches/index.md`; its reasoning round by round: `travail/chasse/<lot>/journal.md`.
- [ ] 10. **Its report** is `travail/reports/<lot>-chasse.json`, audited (`audit_lot.py`) and judged (`juge_sens.py`, `travail/audits/<lot>-chasse-juge-c<N>.json`) by the hunt itself. Exit 1: questions left without an answer, the report written all the same with what was read; each said in `journal.md`, never filled from memory: say them to the dev in the report (step 12).
- [ ] 10b. **No « nothing read » while a work names the town** (the dev, 2026-12-10: _"it is the fifteenth century — it is impossible to find nothing"_): run `python3 -I .claude/skills/research-bulk-entry/scripts/rien_lu_check.py <year> <zone>` — for every town left without a holder it asks the oracle which filed works name it, and refuses the town until each one is in its `checkedWorks` (`{"work": <folder>, "why": <what it says, or why it does not answer — a homonym, a later date>}`). A refused town goes back to its researcher. **A researcher is never told to stop an unfinished lot**: one that reaches its turn limit is resumed to go on reading (on 2026-12-10 I ordered two to write their report at once, and 33 towns came back « nothing read »); lots stay small, about ten towns.
- [ ] 11. **Books the hunt could not open** are in `travail/a-lire.jsonl`: the free ones fetched and filed by `book-reader` agents (`archive.py work`), then `node oracle/src/cli.ts catalog build` and `index build`, then `chasse.py lancer` again (it resumes and reads them); BnF, JSTOR, Gallica read by the historian in the dev's Chrome.
- [ ] 12. **The dev's choices are made in the report, never in a page of text** (the dev, 2026-12-10: _"do you think I want a slab of text?"_): no `besoin-de-toi.md`. `rapport_html.py` marks « Choix du dev nécessaire » on every city where the books contradict the drawn map, the city lies near its border, or nothing was read, with the action in one sentence and buttons he ticks; the cities where books and map agree against the base are corrected without asking. Out of the research, a case the report cannot carry is still said **J'AI BESOIN DE TOI**, one simple question.

**Gate, Entry & Teardown (Historian on Main)**

- [ ] 13. Build `resultats/saisie.json` via `build_saisie.py` (which re-runs `audit_lot.py` directly on every report). **A place that did not exist yet at the date is removed** (the dev, 2026-12-10): a work read says it was founded later (`existedAtYear: not-yet` — Mancha Real, founded under Charles V, sheet of 1400) → its sheet of that year goes to the bin (`trash`, action `supprimer`), never kept, never emptied; the place itself stays when a sheet of another year cites it.
- [ ] 13b. Run `python3 -I .claude/skills/research-bulk-entry/scripts/rapport_html.py <year> <zone>` and `open` the page it writes (`resultats/rapport.html`) — scripted, never written by hand. **What the dev sees** (2026-12-10): on top, the counts (choices to make, corrected by the books, already right, to the bin); then **one card a city** — a table of its three sources (1. the books, 2. the base — `cmsChain`, climbed by `build_saisie.py` — 3. the drawn map), a column a source, a row a level (holder, those above him, the sovereign coloured by its state); beside it a mini-map of the drawn map with the city dotted in red (`resultats/carte-dessinee.json` names the Cartographer's `polities.json` and `registry.json`; `build_saisie.py` keeps each city's `lon`, `lat`); below the table the action, his options as buttons, why nothing was read, the quotations folded; then the frame, the audits, the books to read. **He answers with the bar at the bottom**: « Copier mes choix » (pasted to me) or « Télécharger » (`choix-<zone>-<year>.json` in his Downloads); his ticks stay in his browser between two openings. Apply each choice, then rebuild the report.
- [ ] 13c. **The two guards, on the entry file, before the gate** (the dev's go of 2026-12-10, after Porto was entered under the bishop of Urgell and ten villages under Barcelona by « zone of influence »): `outils/py .claude/skills/research-bulk-entry/scripts/garde_titre.py <the cms:batch file>` refuses a sheet whose holder's QID is not its title's territory; `outils/py .claude/skills/research-bulk-entry/scripts/garde_influence.py <the cms:batch file>` refuses a deduction by zone of influence from a model sheet that is itself wrong or whose chain is not proven. Both exit 1 naming each sheet: nothing is written until both pass. `garde_titre.py` checks only the sheets the file creates: after an `ecrire` that updates sheets, run it once more with `--base --year <year>`. **A title is never chosen on the first letters of a name**: a holder with no title found is refused and said, never matched to a look-alike district.
- [ ] 14. Run `python3 -I .claude/skills/research-bulk-entry/scripts/reporter_tentatives.py <year> <zone> --write` (the agents' own logs carried into the register — never asked of the agents, the dev 2026-12-10: « ils font un truc et ils le font bien »), then the channels the agents do not search (archive.org, Wikipedia's bibliographies, the BnF, JSTOR, Gallica, the atlases on disk) by the historian, then `python3 -I .claude/skills/research-bulk-entry/scripts/region_gate.py <year> <zone>`. Do not enter anything until it returns `OK`.
- [ ] 15. Invoke `/research-enter-in-cms` (`pnpm cms:batch`), then run `check_dropped.py <year> <zone>` and `pnpm cities:alerts --map <year>`.
- [ ] 16. Run `archive.py work / read / given / close`.
- [ ] 17. Re-index the oracle: `node oracle/src/cli.ts index build` (Node 24), then `embed` detached.
- [ ] 18. **Tidy — keep and name what can serve again, delete what no longer serves** (the dev, 2026-12-13: 24 GB of `travail/` were left on his disk because the question « may I empty it? » was only ever written in the journal). What serves again goes to its home **under a name that says what it is**: a book to `atlas et livres/livres/` (`archive.py work`), a map to the cartothèque (`/research-archive-map-sources`), the research's own results in `resultats/`; a file a CMS source cites (`meta.path`) is moved there first and its source updated. **Then `travail/` is deleted** — nothing is kept « until his word ». `inventory.py` must then list nothing left; say in one line what was kept, where, and what was deleted.
