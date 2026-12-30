# The run, in detail

> Moved out of `SKILL.md` on 2026-12-09, word for word, when the page was cut under 5 000 tokens (Claude Code keeps only
> the first 5 000 tokens of a skill after a compaction). The checklist in `SKILL.md` names each step; this is its detail.

## Contents
- Never
- The run (steps 0 to 25)
- A reading is kept only if
- What comes back, per place

## Never

- Never ask the dev to guide the research beyond the form of the setup: what he gives there is help, never proof,
  and the context is mine to build.
- Never a fact from memory. Never a quotation not found word for word in the text read.
- Every researcher or book-reader report is audited by `source-auditor` (`audit_lot.py` + the judge of meaning); its errors are remarks, never a refusal (the dev, 2026-12-21: a research always gives a result).
- Never a holder from Wikipedia alone, nor from the territory drawn on our map. The map is not an input, not a check.
- **Never weigh Wikipedia like a work** (the dev, 2026-11-24, on Lérida: _"Wikipedia is popularisation; a
  professional's work has more value and credibility"_). Against a work read, a Wikipedia sentence loses. **An
  annotated sentence is climbed** to the work and the page its note cites, and stands only if that work says it there
  (Lérida, 24/11: the page put the tribute to Barcelona on Lladonosa 1974 and Miret i Sans 1904; our line had put it
  on Reilly 1993, who says otherwise). **A sentence the page flags itself** — « citation needed », « référence
  nécessaire », « cita requerida », « Belege fehlen », « kaynak belirtilmeli », a section banner « ne cite pas
  suffisamment ses sources » — **is worth nothing** and is never a line. `follow_links.py` lists both in `flags.md`.
- Never start a reading from a city: cross the works; the cities come out of them.
- Never skip a channel. Never enter a holder while the gate refuses. Never delete without his word.
- Never end a research without filing it in the archive; never fetch again what the archive already holds.
- Never settle a divergence: two readings are two lines, each with its work and page.
- **Since 2026-12-21 the chain is the territories', the persons a bonus** (the dev: _« Le de juré, c'est si on a les
  gens. Si on n'a pas les gens, on ne peut pas établir la nature du lien. De toute manière, c'est la carte qui prime »_).
  The four rules below say what to record when a work names the persons — who holds, to whom homage is owed, which
  bond. Recorded, they reinforce a link; absent, nothing is missing; they never refuse a reading nor stop a chain, and a
  homage or a tribute says a dependence of the territory (`files/plans/historian/research-object.md`).
- **Never confuse who holds and to whom homage is owed** (the dev, 2026-12-02: _"who effectively holds the lands, and to
  whom homage is rendered and owed — the de jure; do not confuse"_). For every holder, two questions: **who
  effectively holds the place and takes its revenues** (de facto — the map's chain follows it) and **to whom homage is
  owed** (de jure). A de jure lord who differs is its own line in the note, with its work and page, never the map's
  suzerain (Normandy in 1200: held by John, homage to Philip Augustus at Le Goulet).
- **Never ask the suzerain of a person: ask it of each title** (the dev, 2026-12-04, on Poland: _"each title must be
  studied as a separate branch, even held by the same person, since the hierarchical chain prevails"_ — the de jure /
  de facto of Crusader Kings, his reference). A bond read for one title never serves another of the same man
  (Wenceslas II in 1300: his homage for Bohemia had been copied onto Poland). And **three bonds are never confused**:
  an **alliance, a marriage or a policy** is no link at all (Władysław Herman in 1100, « appeasing the Empire », had
  been entered as « overlordship »); a **homage or a tribute alone** is the de jure line of the note, never the map's
  suzerain (_"paying homage does not mean being a vassal in fact; technically maybe, but in fact, what happens?"_); an
  **effective subjection** is the link — and it needs one fact read in a work: the suzerain takes the taxes, calls the
  host, judges, or invests the successor. The entry checks it by script (`research-enter-in-cms/scripts/chain_check.py`).
  **A commune independent in fact is shown independent** (the dev, 2026-12-04, on the Lombard and Tuscan communes of
  1300: _"if it is something we can bring to the representation of our atlas, let us show it, and own the choice"_):
  its tie to the Empire or the kingdom of Italy, an imperial vicariate included, is a homage (de jure), never the link.
  **Belonging to the Empire is enough to place a country in it** (the dev, 2026-12-04, on the 54 lords of 1300 left
  without a link after two rounds): a county of the Empire **depends** on it even when it holds no fief of the king
  (Waldeck, an allod « ohne alle Lehnsverbindlichkeit » until 1349). One fact read in a work proves the belonging — the
  king's court judges it, it enters the king's peace (Landfrieden), it sits or is summoned among the princes of the
  Empire, a work calls it a county of the Empire — and is entered as the effective link to the kingdom of Germany.
- **Never weigh a principle against the calendar: when two holders share the map's year, the map shows the one who
  holds the land the longer part of it** (the dev, 2026-12-05, on Normandy in 1100: held by William Rufus from January
  to 2 August, by Robert Curthose from September — _"from January to August it is English, so it is English the greater
  part of the year"_). Plain discernment first; a rule is never pushed to a conclusion the calendar contradicts. And a
  change that undoes a choice already on his map is said as such, before it is written.

## The run

**Setup — before any page is opened, Wikipedia included**

0. **The checks, all before anything else** (the dev, 2026-11-23: _"you checked the disk; what else?"_) — each said in
   the journal, a failure said to him at once with its remedy, never met halfway through:
   - **`python3 -I research-bulk-entry/scripts/preflight.py`** — everything a script can check, for every step up to the
     export: the disk (mounted, writable, room, its tree, the library), the Python libraries, the scripts, the agent
     loading this method, archive.org, Wikipedia, Wikidata, Commons, OpenEdition, Persée, the base, his CMS server
     (port 3100), Node 24 and pnpm, the Mac not going to sleep. Exit 1 on any failure, each with its remedy;
   - **then by me, with my tools**: one read of the base (`pnpm cms:batch essai` with `find` operations, or SQLite read-only); the Chrome extension answers; **his logins** —
     JSTOR through the BnF proxy (`www-jstor-org.bnf.idm.oclc.org/action/doBasicSearch?Query=<w>`) shows results, not
     the BnF sign-in page; Gallica's home page opens. The BnF sign-in page with its fields prefilled by his Chrome: I
     click « Me connecter » myself (the dev, 2026-11-26: _"you can log in by pressing the button, the fields are
     prefilled"_) — never typing an identifier or a password. Fields empty or refused → **CONNEXION IMPOSSIBLE**, said
     now, the sign-in tab left open for him. For a night run, all of it before he goes to bed.
   Read `atlas et livres/livres/index.md` and,
   when it exists, `<year>/<zone>/fiche.md`: what is already read is not fetched again. `archive.py open` the research.
   The base already has sheets for this region at this date: « A region already researched », step 1, first.
1. Create the region's note `/Volumes/Acer/atlas-historien/workspaces/find-sources/<year>/<zone>/resultats/note-de-region.md` (sections: Axes given, Resources given,
   Context points given, Context — …, Hypotheses, Holders by district, The hierarchical chain, Index references,
   Cities met in the sources, Existence to read, Attempts).
2. **One question, once — the setup is fast** (the dev, 2026-11-23: _"there must not be half an hour of
   preparation"_). His request carries the zone, the year and, if he has them, his axes and references
   (« Castille 1100, axes : …, références : … »). What it lacks is asked **once, in one message**: « Tes axes et tes
   références pour <zone> <year> ? (rien : je pars sans) » — then go, whatever the answer. Never asked again. Write
   each answer in the note at once, in his words. **What he gives are mostly references of books** (from the
   videos he watches, which give him no summary): **they prove nothing** — they help: sources to read, context,
   words, vocabulary, names, dates **to verify**. He gives nothing: start without.
   **Every item given goes to `<year>/<zone>/donne/`, numbered in the order given** (`01-…`, `02-…`): a file
   (screenshot, map, PDF) is copied there — never moved, his original stays where it is; a list or a text is
   written there as a `.md`. Each has its line in the note's « Resources given »: what it is, where it comes
   from, what I read on it (a map: title, date, legend, names), what it gives to verify, its state. I look at
   every image myself; a name I cannot read is written « illegible », never guessed.
3. `research_log.py say` the research; give him once: `pnpm research-log`, one file a day in `/Volumes/Acer/atlas-historien/workspaces/bulk-entry/research-log/`.
4. `prepare.py <year> <zone>`: what is at hand (the archive included), the order, what is still to do.
4 bis. **Start from what I know — the first layer of verification, before Wikipedia and every channel** (the dev, 2026-12-09: the 1400 was published without the last Byzantine
   possessions, and nobody raised it). Before any page is opened: `<year>/evidents.md` (once per year, completed per
   zone) — from memory, every major actor of the date in the zone, its capital, the territories any historian knows
   it holds, the traps I know (Thessaloniki Ottoman 1387-1403). **An alarm, never a proof**: nothing of it is entered
   in the CMS. A reading, a sheet or a map that contradicts a line **stops** and is read in a work; every agent is
   given the zone's lines in its prompt. **No map is published before every line is checked on it**, the result
   written beside the line.
5. **Build the context myself**: the ten years before the date — further back when his points go further — year by
   year, in the note. Every line names **the date, the place, the actors, the work and page**. No generality.
   His points are checked in it; a point that a work contradicts is said with the work's reading.
6. From the context, list **the precise questions**: this city, at this date, held by whom, of whom.
7. Reread « Never ». A rule that contradicts the request is said to him before starting.

**Execution — each step said in the journal before and after; every attempt by `research_log.py attempt`**

8. Names and hypotheses: every name of each place and actor in each language; every holder ever put forward.
9. Resources he gave — opened first.
   9 bis. **The oracle — a channel of its own, compulsory, before any other** (the dev, 2026-11-25: _"it becomes one more
   source"_). `mcp__oracle__search` with every name (and `qid` for the Wikidata aliases), `mcp__oracle__recall` with
   the question in plain words, filtered by zone and century when the question allows (`zone`, `century`, `work`,
   `lang`). It answers from every book already filed — `atlas et livres/livres/` and the atlases' transcripts in `atlas et livres/atlases/transcripts/` —
   with the book and the line or page: read those passages in the book, never the whole text again. Each query is
   an attempt of kind `oracle` (`research_log.py attempt`); the gate refuses a region without one. A passage is
   the witness of its book, never of the oracle. A book it lacks is fetched by the channels below, then indexed by
   the historian session at the end of the zone (step 24; `region_gate.py` checks it).
10. Wikipedia, every language: priming only — **the second layer, after what I know** (step 4 bis); a page that
    contradicts `evidents.md` stops and is read in a work. List the works its pages cite (`cited_works.py`). **Follow its links,
    as a reader does** (the dev, 2026-11-23: _"I only followed links from Wikipedia pages"_): every map and image of
    the page opened on Commons — author, source, licence, then looked at, its names read; the pages of its actors,
    places, battles and « See also », one to two degrees, each giving its own maps and cited works — **by
    `follow_links.py <out> <lang> "<Title>"`** (`research-bulk-entry/scripts/`), on every page read: page, maps as images with
    their Commons file pages, the index, and `flags.md` — the page's banners of missing sources and its annotated
    sentences with their notes: every annotated sentence that bears on a holder goes to the next channels as the work
    and page to read; every flagged one is dropped.
11. The atlases on disk (`/Volumes/Acer/atlas-historien/atlas et livres/atlases/PDFs/`, listed in its `fiche.md`): their
    text, OCR included, is in `atlas et livres/atlases/transcripts/<book>/texte.txt` page by page (REPO-553), and in the oracle — searched there first; the PDF
    itself opened for its maps and legends, or ruled out with its reason (title, period, index — one test is enough).
12. archive.org: `find_book.py search "<title> <author>"`, then `find_book.py get <identifier> <folder>`. **Then by
    subject, by myself** (the dev, 2026-11-23): the territories, the actors, the region, the period — never only the
    titles he gave. The free scholarly works filed, the loan-only listed; **to him, only what was not found**.
    **An empty search is never an answer** (the dev, 2026-11-24, on « Sandnes neighbouring farms Roussell », dropped
    after one try): the script shows its reformulations, to judge; then find the book's **exact title** by a web
    search, and search that title on archive.org, Gallica and Google Books; the journal says why it is dropped.
13. Gallica. **Its scripts are refused by Cloudflare** (2026-11-25): searched by the historian session through the
    site's own search page in the dev's Chrome, words typed in the field (an address with parentheses is blocked);
    a text served page by page is never read by a loop of requests — listed for the catch-up instead.
14. The BnF, then JSTOR — in his Chrome, never while he tests an app there. Not logged in or refused:
    write **CONNEXION IMPOSSIBLE**, stop everything, nothing counted.
15. In every work read: the index for every name, the passage, the notes and bibliography → the next works.
    One to two degrees. Each index reference written in the note before it is read.
16. A city named in a work: identify it today (Wikidata), list it under « Cities met in the sources », enter it.
17. The existence of each place at the date: looked for in the works too, as far as possible. None found: the
    place stays on its Wikipedia sentence, listed « Existence to read ».
18. The chain above each holder, each link with its own witness (`/Volumes/Acer/atlas-historien/workspaces/find-sources/<year>/toutes-zones/resultats/vassalage.md`). Every `source-researcher` and `book-reader` report (`ROOT/reports/<NAME>.json`) is audited by `audit_lot.py` and `source-auditor` before consolidation: their errors are remarks, never a refusal.
19. Write the note: holders by district with work, page, quotation; contrary readings; attempts counted.
20. A question the six channels did not answer, a work that cannot be had, readings that cannot be told apart:
    **J'AI BESOIN DE TOI** — that case stops, the others go on. The blocked cities are his choices in the
    report (`rapport_html.py`: the three sources in a table, the action, buttons he ticks; « Copier mes choix »),
    never a page of text (the dev, 2026-12-10).
21. Build `resultats/saisie.json` via `build_saisie.py` from every report (the audit's and the judge's errors are notes on the towns they name), then run `region_gate.py <year> <zone>`. Refused: back to the missing channel.
22. `/research-enter-in-cms`, then the message to the coder.

**Archive and tear down — never skipped**

23. File everything with `archive.py`: `work` for each work read, `read` for each reading, `given` for what he
    gave, then `close`. Read each `.md` back.
24. **Index the books filed, at once** (the dev, 2026-12-05: the 428 books of 1300 filed and never indexed, the
    rule being written only as a sentence): `node oracle/src/cli.ts index build` (Node 24, from the archive;
    minutes), then `embed` **detached**, its log in `oracle/data/embed-run.log` (≈ 6.6 passages a second: say the
    hours before launching). `region_gate.py` refuses any region while a book filed is missing from the index.
25. Clean: `inventory.py` lists, with sizes, what `travail/` still holds (Wikipedia pages, lots, copies) and
    anything left on the internal disk; what serves again is kept under a clear name in its home (`SKILL.md`, step 18),
    the rest deleted at once — never left « until his word » (the dev, 2026-12-13). The base, the note and the archive stay.

## A reading is kept only if

- the work is `primary`, `scholarly` or `historian-atlas` for a holder (`encyclopaedia` and `crowd-database` prime, never prove);
- its line carries the work (author, title, year, publisher — copied, never typed from memory), the page, the quotation;
- the quotation was verified on the text, or by eye on the page image when the text is OCR;
- the date it speaks of is copied with it: a source on 1085 says nothing of 1100; a day is written when given;
- a page copying a book is the same witness as the book.

## What comes back, per place

    ## <place> — <date>
    Most probable holder: <territory> (<QID>) — <why: n witnesses against m>

    | holder read | work (author, title, year, publisher) | kind | where | quotation | verified |
    Fragile: yes — one witness / Wikipedia alone | no
    Not found / dropped: <quotation not checked, lead that led nowhere>
