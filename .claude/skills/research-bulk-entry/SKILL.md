---
name: research-bulk-entry
description: The historian's large entry — hundreds or thousands of places of one year and one region put in the CMS in ten fixed steps (candidates, place data, reading and register, dated extracts, sorting by index — agents —, entry files, one `cms:batch` run, script check, clean-up), on a disk that is lent and must stay tidy. Use whenever a whole region, a pool or a list of more than ~50 places is to be entered for a year (« plus de villes », « tous les villages », « saisis la région », « vivier », « lots », « agents de saisie »), and before any wave of agents.
when_to_use: For one place or one deep question, use /research-find-sources then /research-enter-in-cms instead. This skill wraps them at scale.
metadata:
  author: europe-map
  version: '1.0'
---

# Bulk entry — a region of a year, at scale

> **Disposable work goes to `/Volumes/Acer/atlas-historien/TMP/`, then is deleted** (the dev, 2026-12-13): every
> temporary script, temporary data, trial run, test file — anything thrown away after use — is written under `TMP/`, in a
> folder named for the task, never in a workspace, the repository, the session's scratchpad or the Mac's disk; it is
> deleted as soon as the task is done — `/Volumes/Acer/atlas-historien/outils/vider-tmp <task>`, the one deletion a session may run (a `rm -rf` is denied; the dev, 2026-12-14). What can serve again is archived under a clear name in its home
> (`workspaces/<skill>/`, `atlas et livres/`, `cartes/cartotheque/`).

**Outcome**: every place a source attests at the year is in the base, each with the page's own sentence as its line of
existence, and its holder only as the region's note read it in books (below — never the territory drawn under it); the run is checked by script against the base; what will serve again
(the reading register, the dated extracts, the verdicts, the notes) is kept; the downloaded copies are deleted. Written
2026-11-18 from the night of 17–18/11 (1 389 places of western Germany, two waves of 8 agents) and from the dev's call
that day: _"the disk is lent — it must stay tidy, never cluttered or saturated"_ (`.claude/roles/historian.md`).

The rules of entry are `/research-enter-in-cms`'s and the rules of reading `/research-find-sources`'s; this skill only orders them at scale.

## The holder is read in books first — before step 1 (the dev, 2026-11-23)

**What I know is the first layer of verification** (`<year>/evidents.md`, `/research-find-sources` step 4 — the dev,
2026-12-09); **Wikipedia only the second, the priming of a research — never a point of validation** (the dev, 2026-11-23).

The ten steps below prove one thing only: **that a place existed at the year**, by its page's sentence. **They never
give a holder.** A place takes its district's holder from the region's note; the territory drawn under it is never used
(`/research-find-sources`, « Never » and « The run »):

1. **Before any place of a region**: the region's holders at the year are read in books — the works its Wikipedia
   pages cite (listed from the pages, the most cited first), their notes, bibliography and index, the atlases on disk,
   the BnF — district by district, every attempt logged in `workspaces/bulk-entry/registre/attempts.jsonl`, the result in the region's note
   (`/Volumes/Acer/atlas-historien/workspaces/find-sources/<year>/<zone>/resultats/note-de-region.md`: holders, chain, index references, attempts counted).
2. **A place takes the holder of its district from that note**, with the book's line and quotation. **The territory
   drawn under the point is not used at all** — not as a holder, not as a check (the dev, 2026-11-23: _"we do not care
   whether the city is in the country drawn"_). What step 8
   checks is only that the base holds what was read — the quotation, the source, the name — never an agreement with
   the map.
3. **A district the note does not cover**: its places are entered without a holder and listed as _holder to read_.
4. **Step 8 refuses** a holder line whose source is an encyclopaedia alone, or a work absent from the register.

**The gate — run it before step 1, and again before step 7**: `python3 -I scripts/region_gate.py <year> <zone>`.
It refuses (exit 1) while the region's note is missing, while **one atlas on disk** (`/Volumes/Acer/atlas-historien/atlas et livres/atlases/PDFs/`,
the Palgrave atlas of Byzantine history among them — on disk since 23/10 and never opened until 23/11) has no attempt
for the region, while the works cited by the Wikipedia pages (their « Sources », « Bibliography », footnotes) were not
listed, or while no work was read. It prints the attempts by kind and result — the count he judges. A refused region
gets no holder; never go round it.

**What the scripts enforce**: a holder comes only from `<lot>/holders.json`, written by hand from the region's note,
each line from a book read; with that file present `meta.py` runs the gate and stops when refused; `mkv.py` carries
the holder into the entry files; `verifyv.py` refuses « HOLDER NOT FROM THE NOTE », « HOLDER ON AN ENCYCLOPAEDIA
ALONE », « HOLDER LINE MISSING »; `fetch_rest.py` keeps the works each page cites and `cited_works.py` ranks them and
records the attempt « wikipedia-bibliography ». Every script speaks in the journal.

## The layout — always the same

The research's workspace is the archive disk, `/Volumes/Acer/atlas-historien/` (`/research-find-sources`, « The archive »):
the journal and `workspaces/bulk-entry/registre/attempts.jsonl` at its root, and a run's lots under its zone's `travail/`:

```
/Volumes/Acer/atlas-historien/workspaces/find-sources/<year>/<zone>/travail/<lot>/
    cand.json, meta.json, tri-*.json, verdict-*.json, wave*/enter-*.json, result-*.json, rend/
    — the time of the run only: what serves again is filed by archive.py under a clear name, the rest deleted at the end (`/research-find-sources`, step 18)
```

Nothing of a run is on the Mac's disk, not even the session's scratchpad; the Python libraries are on the archive
(`outils/py <script>`, `/research-find-sources`, « The archive »); nothing of the dev's is moved.

## The ten steps

| #   | step                                                                                                                                                                                                                           | output                            | how                       |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------- | ------------------------- |
| 0   | **Before**: **say what the run will cost and what dominates it** (pages, round trips, tokens, hours — measured), with the cheaper way, unasked (`roles/historian.md`, « SAY WHAT COSTS »); give him the journal's `tail -f` command; run `region_gate.py` (refused → the books first, « The holder is read in books first »); write the resume point in `next-historian.md`; the reading is `/research-find-sources`'s hunt — `chasse.py`, `chasse_zone.py` for many lots, three processes at most, never a team of agents (2026-12-15); a year already in base: the correction mode (`bilan_base.py`)             | a resumable run                   | —                         |
| 1   | **Candidates**: a list from Wikidata (QLever) or a pool; drop a QID already in the base and a point within 1.5 km of a sheet of the year (one sign per place)                                                                  | `cand.json`                       | `cand.py`                 |
| 2   | **Place data**: name (fr, else de/en label — **Wikidata's label is the present name, which the place bears; a name of the time that differs is a record of `period-names`, read in the sources at step 3**, `/research-enter-in-cms` « The place »), country, region (the CMS rule: P17, first-level division of P131*), **its district and the territory the region's note puts it under the authority of (`underAuthorityOf` in `holders.json`, REPO-783; no title any more) — none when the note has none; never the territory drawn under the point** | `meta.json`                       | `meta.py`                 |
| 3   | **Reading**: the **rendered** page, once, through the REST API (`/api/rest_v1/page/html/`, 4 threads), said in the journal                                                                                                     | `rend/` (temporary)               | `fetch_rest.py`           |
| 4   | *(no step: the number stays so that the others do not move)*                                                                                                                                                                  | —                                 | —                         |
| 5   | **Sorting**: agents (Sonnet) read up to 5 dated sentences per place and return **the index** of the one proving the place at the year, never a copied sentence; I read 25 random yes and 8 no per lot before going on          | `verdict-*.json`                  | the sorting prompt below  |
| 6   | **Entry files**: the quotation is the exact rendered sentence, found by script (exact, else difflib ≥ 0.85 and carrying the year); the weak ones I judge myself                                                                | `wave*/enter-*.json`, `weak.json` | `mkv.py`                  |
| 7   | **Entry**: the entry files merged by script into one `cms:batch` file; `pnpm cms:batch essai`, read, then `ecrire` — one run, no agent (the MCP is removed, 2026-11-28)                                                                                                                                 | the base, `<file>.resultat.json`  | `/research-enter-in-cms`, « The channel » |
| 8   | **Check**: the base against the files (quotation, title, line, name, region); fix by `update`; `pnpm cities:alerts --map <year>`; one message to the coder (ids, form, counts)                                                 | `bad.json` empty                  | `verifyv.py`, `fixcut.py` |
| 9   | **Archive and tear down** (`/research-find-sources`, steps 16–18 and « The archive »): the works read, **indexed in the oracle** (step 17, checked by `region_gate.py`), and the run's lists, verdicts and results are filed on the external disk (`/Volumes/Acer/atlas-historien/`, the works at its root, the run under `workspaces/find-sources/<year>/<zone>/`); **then the run's `travail/` is emptied** — `rend/`, every downloaded copy, the lot folder — the list and its size shown, the deletion asked of the dev each time. Wikipedia pages are not archived | `travail/` empty, nothing on the Mac, every book in the index | `inventory.py`, `region_gate.py`            |

**The candidates of a new century include its foundations** (the dev, 2026-12-03: _« à partir du XIVe siècle, il y a plus de
villes dans le nord de l'Europe, en Russie »_). A zone that takes its candidates from the sheets of the century before
never sees a town founded since: the 1300 zones did, and 237 of the 293 foundations Wikidata dates 1201–1300 in the north
and east were absent from the base. So step 1 always adds, for the century before the year: Wikidata's settlements with an
inception (P571) or earliest record (P1249) in it, **and** the works' lists of foundations and charters (German eastward
settlement, Lübeck, Magdeburg, Chełmno law, royal and Hanseatic towns) — the works first, Wikidata dates only part of the
towns. The measure of 2026-12-03: `1300/toutes-zones/resultats/fondations-1201-1300-wikidata.csv`; the story CARTO-631.


**A run serves the next ones through the archive**: a later year starts from the region's note, the base and what
the archive holds of the works read.

## The prompts

**Sorting** (one agent per lot of ~290): accept a sentence that says the place was mentioned, given, sold, founded, built,
destroyed, or that a church, castle or manor stood there, at a stated year ≤ the cut-off; refuse another place, a district,
a family « von X » alone, a later date, a guess (« vermutlich », « soll », « könnte ») without an attested mention, finds
without a medieval mention, a jubilee, a table, a forgery; in doubt, no. Output `{q: {v, i, year}}`, every place once.

**Entry** (no agent since 2026-11-28): the entry files become one `cms:batch` file by script — a `find` of the
source by url, a `create` of each place (match by QID) and of its sheet (match by place and year), the quotation copied
by the script from the rendered page; `essai` first, then `ecrire`; the result file gives every id. A mistyped
quotation is fixed by an `update` in a second file, after step 8.

## Gotchas

- **Wikipedia's extracts API answers 429 to bulk reads** (~6 pages a minute, 18/11); the REST API gives the same sentences
  (98 % word for word, measured) at ~15 a minute. Never reuse a previous response after a failed request.
- **Cutting sentences**: « n. Chr. », « a. d. », « u. a. », « 29. Oktober », « 13. Jahrhunderts » are not sentence ends;
  « Chr. » can be one. A single lowercase letter followed by a point never ends a sentence (`mkv.py`, `split`).
- **Never import a script that writes files** (importing `sentences.py` would rewrite the sorting lots): copy the function.
- **Every value copied by hand** — by an agent or by me — passes the script check; two of mine and two of theirs were wrong
  on 18/11. An agent's « created 67 » can be a miscount: the check decides, not the report.
- **A wave's files go in their own folder** (`wave1/`, `wave2/`) before the next build, or the builder overwrites them.
- **The sorting can accept a neighbour**: « Als erste Ohligser Hofschaften wurden 980 n. Chr. Barl … » proves Barl, not
  Ohligs. A wrong sheet of mine I delete myself (sheet, then place, then source — `/research-enter-in-cms`), never left to the dev.
- **Wikidata keeps a former P131 beside the current one, and `meta.py` takes the first first-level division it meets**
  (19/11: Selezivka entered under « oblast de Kiev », its page and its point say Zhytomyr; Bryn under « oblast de
  Moscou », Kaluga by its page). Read each region against the page's first sentence before entry; a place Wikidata ties
  to no division keeps an empty region, never a guessed one.
- **The sentence cutting (`sentences.py`, `mkv.py`) knows German and English only**: on a Russian page a whole paragraph
  was kept as one sentence and the dated one lost (Vytatchiv, 19/11). For another script, cut with that language's
  rules, the quotation checked inside each file.
- **Two downloads at once are throttled** by Wikipedia (42 pages in a quarter of an hour, 19/11): one at a time, the
  best-documented candidates first (sitelinks), and stop at the density asked (memory `enough-cities-not-all`).
- **Local wikitext is not a quotation**: it may serve the sorting, never the line — the line is the rendered sentence.
- **The clean-up comes after the last record of the run, never before**: on 18/11 the copies were deleted while 25 weak
  cases and 10 pages were still open, and `mkv.py` rewrote `weak.json` — 35 pages to download again. Before step 9:
  `weak.json` and `pending.json` empty or decided, every wave checked.

## Scripts — `scripts/`, run with `python3 -I`, the lot folder first

| step | command                                                               | reads → writes                                                                                                                                   |
| ---- | --------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| 1    | `cand.py <lot> <pool.json> <year>`                                    | a pool (list of `{q, lon, lat, url}`) → `cand.json`                                                                                              |
| 0    | `prepare.py <year> <zone>`, `research_log.py say|attempt`, `region_gate.py <year> <zone>` — the zone as the archive names it (`anatolie`) | the journal, `workspaces/bulk-entry/registre/attempts.jsonl`, the archive; the gate reads the attempts and the region's note                     |
| 0    | `count_sheets.py <year> <west> <south> <east> <north> [--list]`       | the base (read-only) → the zone's sheets counted by what carries their holder and their existence                                               |
| 0, 9 | `archive.py check|open|work|read|given|note|close …`                  | the archive on the external disk (`/Volumes/Acer/atlas-historien/`): its checks, the works at its root, the research under `<year>/<zone>/`     |
| 3    | `find_book.py search "<words>"`, `find_book.py get <id> <folder>`     | archive.org → the items found; a work's text → `<folder>/texte.txt`                                                                              |
| 2    | `meta.py <lot> <year> [<zone>]` (the zone when `holders.json` is there: it runs the gate) | `cand.json` (+ `holders.json`) → `meta.json`                                                                             |
| 0    | `preflight.py` | every check a script can make for every step, up to the export — exit 1 on a failure, each with its remedy |
| loop | `build_saisie.py <year> <zone>` | the checked reports (+ `resultats/arbitrages.json`) and the list of the territories already researched for the year, which the research lots share so as never to research the same territory twice → `resultats/saisie.json` and `saisie.md`: the deliverable, sheet by sheet (confirmer, corriger, rattacher, vider, fusionner, supprimer, créer); and `saisie-cms.json`, the `pnpm cms:batch` file (REPO-783: the periods from the sovereign down, with their lines, then every sheet « sous l'autorité de » its territory), `saisie-cms-lignes.json` its detail |
| loop | `loop_state.py <year> <zone> <round>` | the deliverable + `travail/a-lire.jsonl` → `travail/etat-boucle.json`: open questions, books for the readers, books for his browser, questions to dig; whether the loop stops |
| any  | `follow_links.py <out> <lang> "<Title>"` | one Wikipedia page read as a reader does → `page.txt`, `maps.md` + each map as an image (Commons file page: author, source, licence), `links.md` (the index, « See also », works cited) |
| 3    | `fetch_rest.py <lot> <list.json>`, then `cited_works.py <lot> <year> <zone>` | QIDs → `rend/<q>.json` with the works cited (resumes) → `cited.json`, the attempt « wikipedia-bibliography »                            |
| 5    | `sentences.py <lot> <year>`                                           | `meta.json` + pages → `tri-a..h.json`                                                                                                            |
| 6    | `mkv.py <lot> <year>`                                                 | verdicts + `rend/` → `enter-va..vh.json`, `pending.json`, `weak.json` — move them to `wave<N>/` at once                                          |
| 8    | `verifyv.py <lot>/wave<N> <year>`, then `fixcut.py <lot> <year>`      | the base (read-only) vs the files → `bad.json`, `fixcut.json`                                                                                    |
| 8    | `check_dropped.py <year> [<zone> …] [--out <file>]` | every report of the year vs the base (read-only) → the places found and not entered, each with its reason; **exit 1 on any loss** — only `not-yet`, `gone` and the historian's `ARB_REMOVE` may stay out (the dev, 2026-12-06: 1,688 places of 1400 dropped in silence) |
| 8    | `rattrapage.py <year> <zone>` | the zone's losses → `travail/rattrapage/rattrapage-<zone>-<year>.json`, one `cms:batch` file: each place's sheet « sous l'autorité de » its district's territory (found or created; the person in bonus when the base knows it), else the territory of its zone of influence, « source requise »; run it after `saisie-cms.json` (the CMS refuses a sheet whose territory has no period at its year); **exit 1 on a place it cannot build**, named |
| any  | `influence.py measure <year>` (module: `influence.deduce`) | the base (read-only) → the year's agreement table and its two distances, country and n-1, on the territories' chains (`files/plans/evidence-system.md` § 2, principle 12); tests: `influence.test.py`, `rattrapage.test.py` |
| any  | `doc_index.py [folder]`                                             | each script's own docstring → `scripts/README.md`, the folder's index, never written by hand |
| any  | `inventaire_acer.py`                                                  | the historians' disk, folder by folder: size, files, what kind of folder, its `fiche.md` or not, the scripts and notes that still cite it |
| 9    | `inventory.py`                                                        | every `travail/` of the archive and anything of mine left on the Mac → `atlas-historien/a-nettoyer.md` and the journal, measured; shown to the dev before he grants the deletion |
