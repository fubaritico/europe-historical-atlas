---
name: find-sources
description: Compulsory before ANY historical research, reading or check of a holder, a city, a region or a border — load it first, before opening a single page. The historian's research in the dev's priority — what I know, the maps of his scanned atlases, Wikipedia and Commons; then archive.org, the PDFs on Acer, the books filed and their bibliographies (with or without the oracle); then the BnF, JSTOR, Gallica — the maps as the frame, every reading challenged, every step a box ticked. Use when the dev gives a theme, a map, a region, a list of towns or a question of holder (« qui tenait », « à qui appartenait », « vérifie », « recherche », « cherche », « sources », « preuves », « croise », « refais », « reprends », « ça correspond pas »), before /bulk-entry and /enter-in-cms, and whenever a sheet rests on Wikipedia or has no holder.
metadata:
  author: europe-map
  version: '3.0'
---

# Find sources — the historian's research

**Everything on this page is done — every box, in order** (the dev, 2026-12-09: _"I demand that everything be done"_).
**Copy the checklist below into your FIRST answer, before any tool, and tick each box as it is done.** **Boxes 5, 9,
10 and 11 — what I know, the maps of his scans, the maps of Commons, the frame — carry the rest**: when time or turns
run short, cut elsewhere first and say what was cut (2026-12-09: a test cut 9, 10 and 11 « for the budget » and ruled
out 21 PDFs one by one). A box left unticked is
said, with why, before going on; **a box half done is [~], with what is missing** (2026-12-09: a test ticked 10
with no Commons search, Wikimedia having refused it — throttle the requests and try again before ticking). **After a compaction, invoke `/find-sources` again** — only the start of a skill
survives one. Scripts: `.claude/skills/bulk-entry/scripts/`, run with `python3 -I`, each line of the journal by
`research_log.py`. The detail of every step, word for word, is in `references/` — **all of it read at box R, before box 0**.

**The posture: an investigator** (the dev, 2026-12-09). First a context of what is recognised; then every material —
a map, a text — gives clues: words, names of countries, places, princes, dates. **Follow each clue back** to where it
comes from, and let what contradicts the context stop you and be investigated (1400: Johnston's red band on the
Bulgarian coast, followed to the _Tabula Imperii Byzantini_ — Ottoman 1396-1403: the map showed after 1403).

**From the largest to the smallest** (the dev, 2026-12-09): the order of work starts with **the territory of each
sovereign**, roughed out from the maps; then, inside it, the vassals rank by rank through the hierarchy; then the
cities, which place the inner borders and check the frame. Both ways count: the maps keep the cities from absurd
results (1400: votes of modern quarters drew Byzantium away, gave Venice to Treviso), and a city read in a work can
show that a map is wrong (1400: Johnston's band was the state after 1403). When the two disagree, investigate and
decide on the readings.

## The priority — the dev's list, 2026-12-09 (it overrides everything)

1. a. **What I know** — my own culture, from the books I was trained on.
   b. **The maps in his scanned PDFs** (`/Volumes/Acer/ATLAS-BOOKS/`) — some countries are mapped several times.
   c. **Wikipedia and Commons**, their texts and their maps.
   *The scanned books also have their bibliographies scanned.*
2. a. **archive.org**.
   b. **The PDFs already on Acer** (`bibliotheque/`).
   c. **The books downloaded and scanned, and their bibliographies** — with or without the oracle; a book is read again
      and again.
3. a. **The BnF**. b. **JSTOR**. c. **Gallica**.

**Collect many maps before any city — for their names** (the dev, 2026-12-09: _« il te faut la toponymie … tu peux faire des
recherches à partir de la toponymie »_). A map gives the names of the time — polities, peoples, towns, castles, regions —
each a lead to search in the works, and an estimate of the shapes; a CC map may serve the drawing, cited. Wikipedia and
Commons first, _« même si c'est des cartes toutes pourries … faut des cartes »_, to set what he gave against what is
found. Their names go in `<year>/toponymie.md`, by map and region, before the cities.

**The maps are the frame that keeps us from error.** The inventory of cities and the hierarchical chains can produce
absurdities: **challenge the teams**, and say at once what does not hold — **ÇA NE VA PAS**.

## The principles — each with its reason

- **What I know frames and alarms; a work read proves.** A line in the base carries a work read, and its quotation is
  found word for word in the text — what I know points where to look and what to doubt.
- **Wikipedia primes; a work weighs more.** A holder resting on Wikipedia alone, or on the polity our map draws, is a
  lead to read. An annotated sentence is climbed to its work and page; a sentence the page itself flags (« citation
  needed ») carries nothing.
- **A place enters a year when its existence at that date is read or evident.** A modern quarter, or a place known only
  through its district, is checked first (1400: Bağcılar and Beylikdüzü outvoted Constantinople).
- **The works are crossed; the cities come out of them.** Starting from a city narrows the reading to what confirms it.
- **Every channel is tried, the gate is passed, nothing is deleted without his word** — what was not tried is said.
- **The research is filed in the archive**, and what the archive holds is read there rather than fetched again.
- **Two readings that disagree are two lines**, each with its work and page, and the choice made is said.
- **Who holds and to whom homage is owed are two questions.** The map follows who holds and takes the revenues (de
  facto); the homage is its own line (de jure). The suzerain is asked of each title, not of the person. An alliance,
  a marriage or a policy is not a link; a homage or a tribute alone is de jure; an effective subjection rests on one
  fact read (taxes, host, justice, investiture). A commune independent in fact is shown independent; belonging to the
  Empire places a country in it.
- **The calendar guides**: two holders in the map's year — the one who holds the longer part of it, unless the readings
  show a better reason.

## The checklist — copy it, tick it

**Before anything — the reading of the method (the dev, 2026-12-09: « il doit », it is part of the work, not a choice)**
- [ ] R. **Read whole, with the Read tool, every file of `references/`**, in this order: `run-in-detail.md`,
  `rules-in-full.md`, `ladder.md`, `region-already-researched.md`, `archive.md`, `agents-and-loop.md`,
  `reading-accounts.md`, `scanning.md` (≈ 22 000 tokens). Ticked with the eight names. **After a compaction: this page
  and the eight files again.** A rule read there binds like a box of this list.

**Setup**
- [ ] 0. Checks: `preflight.py` exit 0; a read of the base; Chrome answers; JSTOR (BnF proxy) and Gallica open — else **CONNEXION IMPOSSIBLE**, said now. Read `ouvrages/index.md` and the zone's `fiche.md`; `archive.py open`. Sheets already there → `references/region-already-researched.md` first.
- [ ] 1. Create `<year>/<zone>/resultats/note-de-region.md` with its sections.
- [ ] 2. One question, once: « Tes axes et tes références pour <zone> <year> ? (rien : je pars sans) ». What he gives → `donne/`, numbered, each read and written in « Resources given ».
- [ ] 3. `research_log.py say` the research.
- [ ] 4. `prepare.py <year> <zone>`.
- [ ] 5. **1a — What I know**: `<year>/evidents.md` written before any page — every major actor of the zone at the date, its capital, what it holds, the traps. Each agent gets its lines.
- [ ] 6. Context: the ten years before the date, year by year, each line with date, place, actors, work and page.
- [ ] 7. The precise questions: this place, at this date, held by whom, of whom.
- [ ] 8. Every name of each place and actor in each language; every holder ever put forward.

**Execution, in the dev's priority — each channel one attempt or more in the journal**
- [ ] 9. **1b — The maps of his scanned PDFs**: **start from `/Volumes/Acer/atlas-historien/cartes-sommaire.md`** — every atlas he scanned has its page-by-page `sommaire.md` and its pages as PNG under `cartes-scans/<atlas>/`: pick the zone's maps there and Read their PNG. A new scan with no sommaire yet: `ls /Volumes/Acer/ATLAS-BOOKS/` (his folders, never moved or changed) and what he gave (`donne/`). Find the zone's maps by the PDF's contents or by turning its pages: a page to PNG with `sips -s format png <pdf> --out <png>` (first page) or `outils/py` with pypdf/pillow, into `travail/cartes/`; then **Read the PNG to see it**. Per map, in the note: atlas, page, title, date, what it shows for each place of the zone, compared with `evidents.md`. Their scanned bibliographies listed for 2c.
- [ ] 10. **1c — Wikipedia, every language, and Commons**: `follow_links.py <out> <lang> "<Title>"` on each page (its `maps.md` lists the page's maps); `flags.md` read; the works cited listed. Commons searched: `curl -s "https://commons.wikimedia.org/w/api.php?action=query&list=search&srnamespace=6&format=json&srsearch=<region> <year> map"`, then `prop=imageinfo&iiprop=url|extmetadata` for author, licence, source; downloaded with `curl -A europe-historical-atlas-research/1.0` into `<year>/cartes/` (its `fiche.md`: file, author, licence, source), each **Read to see it**. A map based on another atlas is read too, never traced. **Every map found gets its line in `cartes-sommaire.md` the same day** (years, region, file, source, licence, what it shows).
- [ ] 11. **The frame**: our map is `packages/atlas/public/years/<year>/` (polities.json, registry.json), the base's export cut a file a year, `packages/atlas/public/content/` (`years/<year>.json`). Write a TSV of the zone's capitals and major places (name, lon, lat, the words expected) and run `python3 -I /Volumes/Acer/atlas-historien/1400/controle-ensemble/capitales.py <year> <years folder> <content folder> <tsv>`: who holds each point on our map and in the base. Each disagreement with the maps of 9 and 10 or with `evidents.md` written in the note and settled in a work.
- [ ] 12. **2a — archive.org**: `find_book.py search`, then by subject myself; an empty search reformulated, the exact title found by a web search.
- [ ] 13. **2b — The PDFs on Acer** (`bibliotheque/`, their text in `bibliotheque-texte/`): **their maps first** — `cartes-sommaire.md`, section « bibliothèque », lists each atlas's maps by page: the zone's maps opened (page to PNG, Read to see it) and compared like box 9; then their text searched for the names and terms of box 8 (grep, the oracle), its index and bibliography followed. A book with maps of the zone is judged on its maps as well as on its text.
- [ ] 14. **2c — The books filed and their bibliographies**: the oracle (`search`, `recall`) and/or the texts themselves, read again as often as needed; index, notes and bibliography of each, one to two degrees.
- [ ] 15. **3a — The BnF**, **3b — JSTOR**, **3c — Gallica**, in his Chrome (Gallica through its search page). Refused → CONNEXION IMPOSSIBLE.
- [ ] 16. Each city named in a work identified (Wikidata) and listed; its existence at the date read, or « Existence to read ».
- [ ] 17. The chain above each holder, each link with its own witness.
- [ ] 18. **Challenge**: each holder and each chain against `evidents.md` and the maps; the team's reports read for absurdities (an empire missing, a capital in the wrong hands, a place that did not exist). Each said and settled.
- [ ] 19. The note written: holders by district with work, page, quotation; contrary readings; attempts counted.
- [ ] 20. What the channels could not answer → **J'AI BESOIN DE TOI**, `resultats/besoin-de-toi.md`, one simple question each.
- [ ] 21. `region_gate.py <year> <zone>` → OK. Refused: back to the channel it names.
- [ ] 22. `/enter-in-cms`, then the message to the coder.

- [ ] 22 bis. **The map produced** (when the research feeds a drawing): looked at, then set against every map of
  `cartes-sommaire.md` for the zone and the year — coherent, exact when it can be; each difference explained by a
  reading or corrected (`/draw-from-plate`, « Always »).

**Archive and tear down**
- [ ] 23. `archive.py work / read / given / close`; each `.md` read back.
- [ ] 24. `node outils/oracle/src/cli.ts index build` (Node 24), then `embed` detached.
- [ ] 25. `inventory.py`: what `travail/` still holds, shown to him, deleted on his word.

## Detail — one file per subject

| file | holds |
| --- | --- |
| `references/run-in-detail.md` | every step above in full, « Never » with the dev's words, what a reading needs to be kept, what comes back per place |
| `references/archive.md` | the archive's layout on Acer, the work's `fiche.md`, the oracle |
| `references/region-already-researched.md` | a region with sheets already in the base: count, confront sheet by sheet |
| `references/ladder.md` | the book does not have it: other names, district, dates around, other witnesses, next book |
| `references/agents-and-loop.md` | how many agents, the rounds, when the loop stops |
| `references/rules-in-full.md` | every rule with its reason; the libraries and their search URLs; the gotchas |
| `references/reading-accounts.md` | the BnF, JSTOR and the other accounts |
| `references/scanning.md` | scanning a paper atlas |
