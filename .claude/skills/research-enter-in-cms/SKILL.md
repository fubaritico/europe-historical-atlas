---
name: research-enter-in-cms
description: Enter what the historian found into the CMS's base with `pnpm cms:batch` (one file of operations, one run) — a source, a place, a city at a date with its holder and its source lines — searching before creating, one source per line, never deleting, then telling the code instance what was entered so it checks the base. Use whenever the dev asks to put something in the base or the CMS (« saisis », « entre-le dans la base », « mets-le dans le CMS », « tenue par », « ville à une date »), and before any write to the base.
metadata:
  author: europe-map
  version: "1.0"
---

# Enter in the CMS — the historian's procedure

> **Disposable work goes to `/Volumes/Acer/atlas-historien/TMP/`, then is deleted** (the dev, 2026-12-13): every
> temporary script, temporary data, trial run, test file — anything thrown away after use — is written under `TMP/`, in a
> folder named for the task, never in a workspace, the repository, the session's scratchpad or the Mac's disk; it is
> deleted as soon as the task is done — `/Volumes/Acer/atlas-historien/outils/vider-tmp <task>`, the one deletion a session may run (a `rm -rf` is denied; the dev, 2026-12-14). What can serve again is archived under a clear name in its home
> (`workspaces/<skill>/`, `atlas et livres/`, `cartes/cartotheque/`).

**Outcome**: what the historian researched is in the dev's base, each fact with the source that says it, no record
created twice, nothing deleted but the historian's own errors, and the code instance told what to check. Written 2026-11-03 at the dev's request: a
procedure followed by memory drifts from one session to the next — *"the first time you do something it's fine; if it
isn't wrapped in a skill with its recommendations, you end up forgetting something."*

Sources of this procedure: `files/plans/maps-1100-1200-code-and-historian.md` (the two instances),
`files/plans/contribution/source-manager.md` (« Driven by voice »), `files/plans/evidence-system.md` (sources,
témoins, concordance), the collections in `packages/cms/src/collections/`, and `packages/cms/README.md` (« `pnpm
cms:batch` », CMS-592: the operations, their refusals, the result file). When one of them changes, this skill is updated in the same change.

## The channel — `pnpm cms:batch`, one file, one run (since 2026-11-28)

**The MCP server « cms » is removed** (the dev, 2026-11-28: _"it doesn't work, it eats all the tokens, so it goes;
code at once replacement scripts that do everything in one go"_ — one agent round trip per record, ~11 000 for France
and Spain). Everything goes through the coder's command (CMS-592, `23cc85b4`), run from the repository root:

- `pnpm cms:batch essai <file.json>` — on a private copy of the base, nothing of his touched: **always first**;
- `pnpm cms:batch ecrire <file.json>` — for real, the base copied into `packages/cms/.backups/` before writing.
- Options in words, never `--flags` (`payload run` swallows them): `rythme=<n>` (operations a second, 20 by default),
  `resultat=<path>` (by default `<file>.resultat.json`). A command whose first word is not `essai` or `ecrire` is refused.
- **The entry of a research is one file the scripts write** (REPO-783): `build_saisie.py <year> <zone>` writes
  `resultats/saisie-cms.json` — the « sous l'autorité de » elements the zone's chains pass through, taken from the list of
  the territories already researched for the year, which the research lots share so as never to research the same
  territory twice, **from the sovereign down** (the CMS refuses a period whose suzerain has no period covering its start), each with its lines of
  source; then every sheet « sous l'autorité de » its territory, the person in bonus — and `saisie-cms.md`'s part says
  what is confirmed, created, or another reading beside the base's. `essai`, then `ecrire`, then `verify_batch.py`.
- **After every `ecrire` that writes periods, `python3 -I .claude/skills/research-enter-in-cms/scripts/chain_check.py --since
  <the day>`** (2026-12-04; on the periods since REPO-783) — every period to re-read is listed (WIKIPEDIA SEUL, AUTRE
  TERRITOIRE, RECOPIÉ, ALLIANCE; with `--year`, BOUCLE and SUZERAIN SANS ÉLÉMENT): each is re-read in a work, then kept,
  corrected or put in the bin before the export. It flags, it never decides; a period without a line is no fault.
  **The decisions are a file, never typed operations**: `chain_fix.py <decisions.tsv>` (one period a line: `retirer`,
  `suzerain=<territory id>`, `hommage` or `garder`, each with its reason — the work and page, or the rule) writes the
  `cms:batch` file, then `essai`, `ecrire`, `verify_batch.py`, `chain_check.py` again. A period kept goes to the register
  of periods read, `/Volumes/Acer/atlas-historien/workspaces/enter-in-cms/periodes-relues.tsv`, and is not flagged again
  (the links' register, `liens-relus.tsv`, was for the titles' links, gone with them). **A year done**: `year_check.py
  <year>` — every territory in force or cited by a sheet answers to a suzerain, or is sovereign.
- **After every `ecrire`, the one check: `python3 .claude/skills/research-enter-in-cms/scripts/verify_batch.py <file.json>`** —
  every id the result announces re-read in the base, no id announced twice (2026-11-28: `ecrire` once announced id 1054
  for 49 creations and wrote none; each lead's own check had misread a clean result). « OK n/n » or the export waits.
- Two runs never write the same sheet at once — an update re-sends all its lines.

**The file**: `{ "operations": [ … ] }`, each `{ "op": "find"|"create"|"update"|"trash", "collection": "<one of the
ten>", "ref"?: "<name>", "locale"?: "fr"|"en" }` and, by gesture — `find`: `where`, `limit`, `page`, `sort`, `depth`
(0 by default), `trash`; `create`: `data`, `match` (a filter, or `false`); `update`: `id`, `data`; `trash`: `id`. An id
or a value may cite an earlier operation: `{ "$ref": "<name>" }`. **A creation searches first**: a source by `meta.path` (CMS-711), a
place, a person or a territory by `wikidata`, a sheet by `place` and `date.start.year` — one found is reused (« déjà
là »), two found refuse the creation.

**What it refuses, said on the line, the rest going on**: a field the collection does not know, `deletedAt` written by
hand (use `trash`), a person, a territory, a confession or a reason of importance put in the bin, and whatever the CMS
refuses. **An `update` carrying `lines` replaces them all**: send the existing lines with the new one.

**What it says**: one line per operation (rank/total, what happened, time, time left) and the result file with every
id created or found; exit 0 all through, 2 with refusals, 1 an unreadable file. It writes while his CMS server runs
(a write waits up to 10 s for the base). **The files are built by script, never typed by an agent**; the check of
`/research-bulk-entry` (step 8) reads the base after.

## The frame — never crossed

- **Since 2026-11-23, `/research-find-sources` (« Never », « The run ») comes first** (the dev): a holder is entered only from a work
  read — never from Wikipedia alone, never from the polity drawn on the map; a case the research cannot solve goes to
  him (**J'AI BESOIN DE TOI**) instead of being decided. Where a rule below says otherwise — « Then decide », « the
  map's vassal », a point valid by the duchy drawn under it — the obligation wins. A place whose holder is not read yet
  is entered with its line of existence and no holder, and listed in the region's note as _holder to read_: a debt
  to pay, since every place still has a belonging to find.
- **An allegiance or a witness is never a holder** (the dev, 2026-11-27, CARTO-585). A holder line quotes a sentence
  that says **who held the place** — his lordship, his fief, his rights there. A sentence that says whose side a lord
  took (« erkannten Philipp an », « von Seiten des Königs Otto »), or that a man witnessed a charter (« dann die
  dienstmannen … »), says nothing of the place: it is not a holder line, even « by district ». Found on 27/11 in 447
  sheets of 1200, all given to the king of Germany on one witness line laid in series. A district whose lord is not
  read keeps no holder — never the king, nor the sovereign, by default.
- **Through `pnpm cms:batch` only.** Never the seed (`pnpm seed:cms` once ran on his base), never SQL that writes, never
  the REST API by `curl`. Always `essai` before `ecrire`; a run that ends in refusals (exit 2) is read line by line
  before anything else.
- **I undo my own errors — never the dev** (the dev, 2026-11-18: _"I no longer delete your mistakes"_; CMS-454,
  `77cb1589`). A wrong value is corrected by `update`. A record that should not exist **and that I entered** is **put
  in the bin**, never deleted (CMS-508, the dev's go of 2026-11-24 — 39 sheets deleted that morning had to be put back
  by hand): a `trash` operation by its `id` (never `deletedAt` written by hand — refused). It leaves every
  search and the export; the dev restores it, or empties the bin, in the admin — my key deletes nothing. On
  `place-periods`, `places`, `period-names`, `sources`, `authority-elements` (and `titles`, `hierarchy-links` until CMS-784) only; never a record of the dev's, nor
  one I did not create; never `people`, `territories`, `confessions`, `importance-reasons`. Two refusals to expect: one
  record at a time, by `id` (a `where` writing `deletedAt` is refused); a place a sheet or an event cites, a source a
  line cites, a title a link or a sheet cites, is refused and the message names what cites it — so undo **in order:
  the sheet, then its place, then its source**. Read the record (find by id) before, check after that a plain find no
  longer returns it. Each record put in the bin is said to the code instance with the others of the batch.
- **Two duplicates are merged by a command, never by hand** (CMS-509 — the Ponthieu merged by hand on 2026-11-23):
  `pnpm cms:merge <collection> <id kept> <id merged away>`, from the repository's root, while no agent writes. It
  copies the base, moves every record that cites the one merged away — titles, lines, sheets, houses — to the one kept,
  then puts it in the bin, all or nothing; it names what the merged-away record held of its own (its lines, its names in
  other languages), to carry by hand if they matter. It works in every collection with a bin, the registers included —
  the one way to retire a territory or a person, whose records my key never puts in the bin itself.
- **A quotation is pasted, never retyped** (2026-11-23: eight quotations altered in one evening — maître for maitre,
  uğrattı for uğratıp — by entry agents and by me, each retyping a text it had read). The content of every call is
  printed by a script from the checked report, JSON-escaped, and pasted as it stands; after a wave, a script compares
  the base with the report (`verify_batch.py`, « The channel »).
- **Every fact with its source.** A value with no source is not entered. A fact *de mémoire* is never entered — it is
  researched first (climb the chain of reference: the quotation, then the work Wikipedia or the page cites).
- **A line speaks of the sheet's date** (the dev, 2026-11-10). A quotation is a line of the 1100 sheet when the holding
  it states runs through 1100: a span (« from 1097 to 1105 »), or a tenure begun earlier and not ended before 1100
  (Muggia given to the patriarch in 931). A single event at another date (consuls in 1179, a fire in 1110, a coronation
  in 1102) is never a line — *« pour l'instant, à moins qu'on trouve d'autres sources ; ça me paraît raisonnable »*.
  **Unless it bears on the sheet's date** (the dev, 2026-11-12): a quotation dated otherwise is kept as a line when it
  proves, supports or corroborates the holding at the sheet's date — *"if it proves, supports or corroborates my claim,
  you keep it"*. Lived on the county of Knin: « Knin joined the Croatian-Hungarian kingdom in 1102 » says Croatia was not
  yet Hungarian in 1100, so it is a line of the 1100 sheet. A date that says nothing of the sheet's (consuls in 1179)
  stays out.
- **A divergence is kept, never settled.** Two sources that disagree are two lines, each with its own value. The dev
  arbitrates; the concordance is computed, never typed (`evidence-system.md`).
- **The sheet shows the most probable holder, with its QID — even where the sources diverge** (the dev, 2026-11-06:
  *« sinon ça ne servirait à rien de faire une assertion sur la probabilité d'un ensemble de sources »*). The lines
  keep every reading, the contrary one included; the sheet's `holderName` + `holderQid` is the reading the sources
  make most probable, and the summary to the code instance says why. A holder with no QID only when there is truly
  none to name (« Aucun — ville abandonnée »), declared as such.
- **The holder is the nearest lord the sources prove, not the level the map draws** (the dev, 2026-11-14: the online
  MVP stops at one hierarchical level for readability, *"but later we will have to send everything"*). Bautzen in 1100
  is held by Wiprecht of Groitzsch, who holds it of the Duke of Bohemia: the sheet names Wiprecht, even though the map
  draws only Bohemia. The Cartographer then says « to declare » until the base knows who that lord holds of — CMS-422
  (a polity entered like a place, with the source of its suzerain) and CARTO-435 (climbing the chain) close it. A
  sovereign or a polity is named only when no lord below it is proven.
- **The holder is the superior, never the owner** (the dev, 2026-11-14: *"it lets us lay our little plots to cut the
  territory — so stop this hypocrisy"*). The holder is the lord the place answers to — count, margrave, duke, a church
  only where it holds the lordship (comital rights, an immunity). An abbey given the village, a bishop drawing a rent or
  a tithe, a noble owning manses is the **owner**: useful, kept as a note or its own line, never the sheet's holder.
  Pitten: the counts of Formbach owned the lands, the place obeyed Margrave Ottokar II — the sheet names Ottokar.
- **Every place carries the hierarchical tree above its holder, up to the sovereign** (the dev, 2026-11-14: *"we must
  have the tree of vassalage per place"* — held by Schmurtz, who answers to the counts of Basel, who answer to the duchy
  of Alsace, which answers to the Holy Roman Empire). **A point in the Cartographer is valid only when this chain climbs
  without a gap to the sovereign.** Climbing it is also the check: each link —
  this vassal really held of that suzerain at the date — is proven by its own witness, so a wrong holder shows up as a
  link no source carries. **Each link is established once for a given date**, then reused by every place under that
  lord: more work once, more reliability everywhere (the dev, same day). They are entered in the base as the territories'
  « sous l'autorité de » elements (`authority-elements`, CMS-775; step 5 below), the sheet « sous l'autorité de » its territory; the year's register `/Volumes/Acer/atlas-historien/workspaces/find-sources/<year>/toutes-zones/resultats/vassalage.md` — one line per link: the vassal,
  its suzerain, the witness, the doubt if any — stays the working list every research lot reads first and extends.
- **The map is the dev's.** A fact that changes a border or a suzerain is entered as a source line *and* sent to the
  code instance; nobody touches `years/` — he decides in the Cartographer.
- **His server is his.** If `localhost:3100` does not answer, tell him; never start, stop or restart it.
- **The key never enters the conversation** — not read, not echoed, not written in a file of the repository.

## When the sources stop short — research until there is a name (the dev, 2026-11-06)

> *"You must always insist, insist until you have an answer."* And: *"At some point you have to decide. But you name
> the source."*

- **Every sheet gets an entity, an identity, an identifier**: a holder and its QID. « Musulmane », « chrétienne »,
  « taïfa non établie » are not holders — they are where the research goes on.
- **Climb two or three degrees of separation.** The polity a source names ended before the date → who replaced it
  (Wikidata « replaced by », « followed by », the polity's own page) → who held the place at the date. A neighbouring
  town of the same district whose holder is known at that date is a degree too. Lived on 06/11: the taifa of Tortosa
  ends in 1099 on Wikidata → who took Tortosa → so who held Siurana and Horta in 1100.
- **Where to look, beyond Wikipedia**: `/research-find-sources` — the libraries in their order, archive.org among them, and the
  reading accounts he opened — the BnF in every lot, JSTOR.
- **Then decide.** When the search ends with no source naming the holder at the date, the most probable one is entered
  anyway, with its QID. **The line names the source it stands on** — the one that names the predecessor's or the
  neighbour's holder — with its quotation, and is marked as a deduction (« source requise », below); the reasoning is
  written in the year's file (`/Volumes/Acer/atlas-historien/workspaces/find-sources/1100/toutes-zones/resultats/questions.md`), the home of the questions.
- **A source created is cited by a line of the same batch.** A source attached to nothing is a fault (06/11, « Sos,
  castillo », created and never cited). The sources « Carte » of the cartothèque are the exception (`/research-archive-map-sources`).
- **Every source created carries its `citation`, what the reader sees** (CMS-711, the dev, 13/12/2026: _« ce qui les regarde,
  c'est où trouver l'information, la page »_): « Author, Title (Publisher, Year) », the page when the source is one place of a
  work. **`url`** only the reader's link, an http(s) address alone; **`meta.path`** and **`meta.provenance`** are ours (a path
  of the disk, a note, how it was found), never exported. A disk path never goes in `citation` nor `url` — on 13/12, 905 of them
  in `url` broke the export for hours. A source without citation stays empty for the reader:
  `outils/py .claude/skills/research-enter-in-cms/scripts/citation_toutes.py <a NEW batch.json>`
  writes, to the path given, the updates of the sources **already in the base** without citation — **it overwrites that
  file**: never give it the entry file (on 13/12 it emptied the Gaule 500 file). The sources a file creates get their
  citation in the script that builds the file.
- **A QID written in an entry brief is read on Wikidata first, never from memory** (2026-11-14: three Czech regions given
  from memory were a calendar, a national anthem and a TV series — the agent caught them). The brief gives the place's
  QID from the report and lets the agent read the region on Wikidata.
- **A work in copyright is quoted short** (the coder's remark, 2026-11-14, as for the Duby): the lines go out in the public
  export (`content/years/<year>.json`), so a quotation from a recent book or article is the one fact — one stretch of its own
  words, under about 200 characters — never a passage. Public-domain editions and CC texts are quoted as needed.
- **Every place has a belonging — climb until there is one** (the dev, 2026-11-14: *"tous les lieux doivent avoir une
  appartenance, c'est ça le jeu, il faut les trouver"*). When no witness names a local lord, the holder is **the vassal
  that holds the district** at the date (the duke, the margrave, the count of the county), with a line citing a source on that vassal's tenure; the holderName is that vassal's own name, nothing
  added (Kraubath → the duke of Carinthia, Würmla → the margrave of Austria). The sheet names the first link only: the
  chain above it, up to the highest suzerain, is the register's (« Every place carries the hierarchical tree », above),
  each link proven once. « No witness names a lord below the Empire » is never a reason
  to leave a place out: climb one level, not to nothing. Only the Empire itself, when no vassal is between, is the holder.
- **No source → the holder is deduced, marked « source requise »** (the dev, 2026-11-28: _« tu déduis, tu fais comme
  tout le monde »_): the lord of the district, else the holder of the nearest neighbours **whose holder line is read in a
  work** — every read neighbour counts, the king's or a sovereign's included (28/11: a script that skipped royal
  neighbours sent Saint-Flour to Rodez and Gellone to Montpellier, while Issoire, Le Puy and Lodève, read, were the
  king's). The line's `where` begins « source requise — déduit du district de … : ». A neighbour itself deduced is never
  the witness. In England the district is the Domesday shire.
- **The zone of influence decides what a neighbour gives** (the dev, 2026-12-06; `files/plans/evidence-system.md` § 2,
  principle 12): the nearest place whose holder is read **at that place** gives its **country**, and its **direct vassal
  of the sovereign** (the n-1), each up to the distance where the year's measure still agrees 9 times in 10 — never
  its immediate lord, which two neighbours share barely one time in two. **Applied by script, never by hand**:
  `python3 -I ../research-bulk-entry/scripts/influence.py measure <year>` gives the year's distances (1400: the country within
  15 km, the n-1 nowhere), and the preparer calls `influence.deduce`. The line's `where` begins « source requise —
  déduit de la zone d'influence de <place>, <n> km : ». Beyond, or between two read places of different countries at
  comparable distances, the belonging is uncertain (« appartenance incertaine »): the sheet is entered fragile with
  the nearest country, and the map hatches it.
- **A place found is never dropped for want of proof** (the dev, 2026-12-06: _« s'il y a un détenteur et qu'il y a un
  lieu, ça ne sort pas de nulle part »_): **a holder read at the date is also the witness that the place existed then**
  (`existed`, the same line); **a territory the base lacks, or that has no « sous l'autorité de » element at the year,
  makes it be created** (the territory, its element, its line; the person in bonus), never the place set aside. A builder that cannot enter a place **stops and names it with its
  reason** — never a silent drop.
- **No sheet without a line** (the coder's remark, 2026-11-14, taken by the historian): a sheet with no line asserts the
  place at the date with no source — so the climb above always brings its line. A place is left out only when a source
  says it **did not exist yet** (`not-yet`); an unknown existence with no holder read is entered fragile by the zone of
  influence, never left out. What is left out is listed in the region's note (`/Volumes/Acer/atlas-historien/workspaces/find-sources/<year>/<zone>/resultats/note-de-region.md`).
  **A sheet already in the base for a place that did not exist yet is removed** (the dev, 2026-12-10): `trash` by its
  id, after reading it — the sheet only, the place kept when another year's sheet cites it; the work that dates the
  foundation is named in the note and in the message to the coder.

## The order — sources first, then the place, then the city at a date

A record points to the ones before it, so they are entered in this order. **Search before every create**: a record
that exists is reused (its id), never created again.

1. **The source** (`sources`). Search by `url`, then by `title`.
   - `title` (required), `author`, `publisher`, `editionYear`, `url`.
   - `kind` — what sets its reliability: `primary` (document of the time), `historian-atlas`, `scholarly`,
     `encyclopaedia`, `crowd-database` (Wikidata, OpenHistoricalMap).
   - `licence` when known: `public-domain`, `cc0`, `cc-by`, `cc-by-sa`, `all-rights-reserved`.
   - **The work at the end of the chain is the source**: a Wikipedia page that cites a book → the book is a source, the
     page another, and the page's `copyOf` names the book — sources that copy one another are one *témoin*.
2. **The place** (`places`). Search by `wikidata` (the `Q…`), then by `name`.
   - `name` in French (required; French alone since 2026-11-23, no locale to choose), and **`otherNames` with an English line,
     required since 2026-11-23** (CMS-495) — the same table as a territory's (step 5): `[{ "language": "en", "form":
     "Ankara" }]`, Wikidata's English label of today's name; none there, the form a source gives. **A translation is never left empty** (the dev, 2026-11-22): a
     place saved without its English line is refused, an update too — the 159 places Wikidata does not name are in
     `../../../files/plans/contribution/noms-anglais-a-faire.md`, each given its line in the same update.
   - **The place bears its present name; the name it bore at the date is a record of its own** (the dev, 2026-11-21:
     _"the base should hold its present name, today, and the name it had at the time of the sheet"_ — Ankara is «
     Ancyre » in 1100; `../../../files/plans/contribution/names.md`, CMS-495). The map writes the name of the time
     alone; with none on the sheet, it writes the place's name.
     - `name` (fr) is **today's name**, as Wikidata's French label gives it (« Ankara »); the English line of
       `otherNames` today's English name. `wikidata` whenever the place has an item.
     - **Only when the name of the time differs from today's**: a record of `period-names` (« Noms d'époque »),
       searched by `place` before creating — `place` (the place's id), `forms`, one line a language, each
       `{ language, form }` with the language among `fr`, `en`, `es`, `it`, `de` and never twice the same (another
       spelling in one language is another record), and `lines`, each `{ source, where, quotation, asWritten }` —
       the source the name was **read in**, never Wikidata's label. The French form always; the English one whenever
       a source gives it. Then the sheet's `periodName` is that record's id (step 3). A name is entered once and
       reused by the sheets of every year it holds for.
     - Same name then and now (Paris): no record, nothing on the sheet.
     - **A place entered before 2026-11-22 may still bear its name of the time as its name** (132 names differ from
       Wikidata's, `../../../files/plans/contribution/noms-a-trier.md`): never rename one in passing — the map
       reads it — report it in the message to the coder.
     - **After every entry, `pnpm names:check`** from the main tree (read-only, about 4 minutes, beside
       `pnpm cities:alerts`; the coder's, `49d160db`): it compares each place's name with Wikidata's and rewrites
       `noms-a-trier.md`. A name listed there is either a name of the time (the place takes today's name, the old one
       becomes its « Nom d'époque ») or a variant to keep — said to the coder, who adds it to the kept names.
   - `location` — **its form for `cms:batch` (Payload's local API) is proved by an `essai` of one place before any run**:
     the MCP took an object `{ "longitude", "latitude" }` and stored Payload's `[longitude, latitude]` tuple; the local
     API may take the tuple. Wikidata P625 gives the latitude first: read both by name.
   - `wikidata` = `Q` followed by digits, or nothing.
   - `existsFrom` / `existsTo` only with a source; `existsTo` empty while the place exists.
3. **The city at a date** (`place-periods`). Search by `place` first: **one sheet per place per year** — the server
   refuses a second one, so an existing sheet is **updated** (a line added), never duplicated.
   - `place` (its id), `date.start.year` (required; `date.end` makes it a span), `importance`: `capital`,
     `large-city`, `city`.
   - `periodName` — the id of the place's name of the time, when it differs from today's (step 2); the server
     refuses a name entered for another place.
   - `holderName` + `holderQid` — the polity holding it at that date. **Never the id without the name.**
   - `testimonies`, one line per thing a source says: `source` (its id), `subject` and the one value it names —
     `holder` → `holderName` (+ `holderQid`) · `population` → `population` · `importance` → `importance` ·
     `reason` → `reason` · `community` → `confession` — plus `where` (page, chapter, section) and `quotation` (the
     source's own words). A `holder` line also keeps **`holderAsWritten`**, the name exactly as the source writes it
     (« Mathieu, comte nantais ») — identity is a claim (`../../../files/plans/contribution/vassals/vassal-chain.md`); never normalise it.
   - `communities` (CMS-433), one per religious community a source attests: `confession` (its id, from
     `confessions`), `weight` — `dominant` (the larger part of the city) or `present` (a quarter, a minority) — and
     `weightAttested`, **`true` only when a source's words say that weight**; the presence alone attested, it stays
     `false` and the map shows the weight as supposed. **Each community needs a line** with the subject `community`
     citing the same confession, or the sheet is refused. The holder's confession is never entered: it follows from the
     holder.
   - `title` is written by the server (« Paris — 1100 »): never set it.
4. **A person or a house** (`people`, « Personnes », CMS-422 step 1). Search by `wikidata`, then by `name`: **two
   records for one person is the error this register exists to avoid** — in doubt between two homonyms, create
   nothing and ask. Any person the sources name, lord or not.
   - `name` (French alone since 2026-11-23) and **`otherNames` with an English line, required** — Wikidata's
     English label, as for a place (step 2); `kind` — `person` or `house` (a dynasty, a noble family: Wikidata P31 Q13417114,
     Q8436, Q164950), `wikidata`.
   - A person: `born`, `died` — each `{ year, month, day, circa, margin, calendar }`, **the calendar as Wikidata gives
     it** (Q1985786 = `julian`), never converted; `house` = the id of the house's record, entered first.
   - A house: `founded`, `ended`, `founder` (a person's id).
   - **No rank, no role, no confession** on the record: they are claims (titles, events, communities).
   - Pre-filled from the Wikidata id (P569, P570, P53); a date Wikidata lacks stays empty — never guessed.
   - **`wikidata` is unique** in places, people and territories (b76c62c, 15/11): a create or a correction that
     repeats a QID another record carries is refused (a validation error on « wikidata »). Never retry with an altered
     QID: find the record that carries it and reuse it. An empty `wikidata` is stored as absent.
5. **The « sous l'autorité de » elements** (`authority-elements`, CMS-775; the dev, 2026-12-22 — titles and links of titles are no
   longer written: they are deduced, and go with CMS-784). A period is a territory, what is above it — a suzerain
   territory (`answersTo: suzerain`, `suzerain`), no one (`sovereign`, a reading says so) or `unknown` — its `nature`
   (`effective`, `homage`), its `date` (`start.year` required; `end` when a source gives it — without it, the period
   lasts until the next of its nature starts), `persons` in bonus, `lines` of source optional. **One period per
   suzerain, never one per person**: the ten dukes of Brittany under France are one period, ten persons. The CMS finds a
   period again by territory, answersTo, suzerain, nature and start year: a file run again creates nothing twice, and
   two readings of one start with two suzerains are two periods (a divided history). **Enter from the top down**: the
   CMS refuses a suzerain with no period covering the start, a loop, a territory under itself. A sheet is
   `underAuthorityOf` a territory a period covers at the sheet's year (refused otherwise), `holderPerson` in bonus —
   `holderTitle` is no longer written. `build_saisie.py` writes all of it (above); by hand only what it lists « à créer ».
   **A period is an effective subjection** (the dev, 2026-12-04; `/research-find-sources`, « Never »): never an
   alliance, a marriage or a policy; a homage or a tribute alone is `nature: homage`; a bond read for one territory of a
   person is never entered on another of his territories.
   - **A territory** (`territories`, « Territoires »): `name` — its French name, French alone —
     `kind`, `wikidata`, and **`otherNames` with an English line, required since 2026-11-23** (CMS-495):
     `[{ "language": "en", "form": "County of Champagne" }]`, other languages (`es`, `it`, `de`) optional, French
     never. A territory saved without it is refused (« Le nom en anglais est obligatoire ») — **an update too**, so a
     territory still without one (the list in `noms-anglais-a-faire.md`) is given its English line in the same update.
     An update that carries `otherNames` replaces the whole table: send back the lines it holds.

## After each batch — say it, then let it be checked

1. **Tell the dev, in French, in a few lines**: what was entered (names, not ids), what was reused, what was refused
   and why, what diverges.
2. **Send the code instance one message** (`ListAgents`, then `SendMessage`): the collection and the ids created or
   changed, **every name of the time created** (its id, its place, its forms) and every place met that still bears a
   name of the time as its name. The code instance reads the base **read-only** (`sqlite3 "file:packages/cms/cms.db?mode=ro"`) and reports
   any fault to the dev; the historian then corrects it by `update`.
3. **The year's file stays the home of the questions** (`/Volumes/Acer/atlas-historien/workspaces/find-sources/<year>/toutes-zones/resultats/questions.md`): the question, the
   answer, its certainty, its sources — the base holds the facts, the file the reasoning (CMS-338).

## Gotchas

- **An `ecrire` that ends in exit 2 on a « Failed query » is never re-run as it stands** (2026-12-06, Hungary-Poland
  1400): the result announced as created sources, places, people and territories that were not in the base, and the
  re-run created again every person and territory **without a QID** (matched by nothing): 33 territories, 29 people,
  45 titles and 26 links twice — and again for Italy the same morning (36 territories, 46 people), the lost operations
  having been only sources, places and sheets: **every** QID-less person or territory of the file is created again, not
  only the lost ones. So: `verify_batch.py` (it names the ids announced and absent), re-run, `verify_batch.py <file>
  <second result>`, then **`scripts/undo_duplicates.py <day> <out.json>`** — it moves the sheets and periods citing a
  duplicate territory or person to the one kept and bins the duplicate periods (one `cms:batch` file: `essai`, `ecrire`,
  `verify_batch.py`, the script again until 0). The duplicate people and territories go only by `pnpm cms:merge`, which
  copies the base each time — said to the dev before a series (CMS-663: a merge by lots). **The cause** (the coder,
  CMS-593): any reader of `cms.db` during an `ecrire` — an `essai`, a `verify_batch.py`, `sqlite3`, the drawing chain
  (`build_communes.py` reads the sheets) — can make a COMMIT fail, which Payload swallows. **Never `ecrire` while the
  chain runs or another run reads the base**; the operations lost are only those of the failed commit.

- **A grouped update (`where`) is run in parallel by Payload** (3.92, `operations/update.js`): when the list holds both
  ends of one link (a vassal title and its suzerain title), that link is rewritten twice at once and the refusal names a
  duplicate line id in `hierarchy_links_lines` (16/11, titles 29 and 11). Nothing is lost, but update such titles one by one.
- **A refusal names every issue** (the sheet is checked by `core/data/citySheet.ts` before it is saved): read them all,
  fix them all, then retry once. Never retry blind.
- **An interrupted or refused call may have acted**: search for the record before creating it again.
- **The importance reasons: find, create, change — never delete** (`importance-reasons`, opened 2026-11-13, CMS-431). A
  `reason` line or the `reasons` field cites one by its id, found with `find` — never guessed. **Search before creating**:
  a reason that exists is reused; one created names its faith when it has one (« évêché orthodoxe », « grande
  mosquée ») — the sign on the map depends on it. One is misspelt in his data (« pelrinage »): use its id, never re-type
  the name, never correct it yourself — it is his.
- **The confessions: find, create, change — never delete** (`confessions`, CMS-433): a community and its line cite one by
  its id, found with `find`; one that exists is reused, never created twice.
- **A change the dev made by hand in the admin is his**: an `update` over it is said to him before it is made.
- **He dictates by voice**: a garbled name is a dictation error — say what you understood before entering it.
- **A city entered is not shown in the atlas** (CMS-391, 2026-11-08): « Afficher la ville dans l'atlas » (`showInAtlas`)
  is unticked by default, and the box is the dev's — the historian's cities serve the Cartographer's borders. **Set it only
  when he asks for it** (2026-12-13, the year 500 from Spruner-Menke K01: _« toutes les villes doivent être affichées dans
  l'atlas »_): `"showInAtlas": true` on the sheet in the `cms:batch` file — accepted by `cms:batch` (283 sheets that day; the
  MCP had refused it on 08/11). Unasked, never set it; say it to him.
- **Reply in French**, the records' French fields in French, never franglais.
