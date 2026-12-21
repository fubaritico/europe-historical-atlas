---
name: research-peoples-and-territories
description: The historian's loop for a year before feudalism (500, 600, 700) — the land is held by peoples and kingdoms more than by cities, so the research hunts the names (peoples, territories, towns), reads each people's royalty, king and capital, reads the limits between territories (rivers, relief, the places that pin them), and hands the dev a drawing plan to confront with the maps. Loops by rounds on shared JSON documents between the two historian sessions and their agents. Use for any research of a year up to ~700, « les peuples », « les territoires », « les limites », « la chasse aux noms », « plan de dessin », « capitale », « royauté ». After 700, the towns weigh more and /research-find-sources leads.
metadata:
  author: europe-map
  version: '1.0'
---

# Peoples and territories — the loop of a year before feudalism

> The dev, 2026-12-13: _« on n'est pas à la même époque … c'est des étendues de territoire »_; _« c'est la chasse aux noms : nom de
> territoire, nom de peuple, nom de ville »_; _« un plan de dessin solide »_ that he confronts with the maps; _« un workflow avec
> loop et itération … des documents que vous passez entre vous … le JSON qui doit remonter »_. The hierarchical chain of a town
> (`/research-find-sources`) holds badly on territories of zones of influence: here the **territory is the alternative**.

**Everything of `/research-find-sources` holds** (its spirit — look, compare, read, again —, its « Never », the oracle, the disk, the
auditor, `/research-enter-in-cms`); this skill adds what a year without feudalism needs. Disposable work in `TMP/<task>/`.

## The documents — one folder a year, `workspaces/find-sources/<year>/`, passed between everyone

| file | who writes it | what it holds |
|---|---|---|
| `evidents.md` | each session, its section | what we know before reading — an alarm, never a proof; the maps' real dates |
| `peuples.tsv` | each session its rows (`session`), from audited reports only | a row a people: `people`, `people_qid`, `kingdom`, `kingdom_qid`, `rive_region`, `royaute`, `roi_500`, `roi_qid`, `capitale`, `capitale_qid`, `suzerain_effectif`, `de_jure`, `temoins`, `cartes_et_leur_date`, `session` |
| `limites.json` | each session its limits (`session`) | `{"year", "limits": [{"id", "between": [A, B], "feature", "anchors": [{"place", "side"}], "witnesses": [{"work", "where", "quote", "file", "date"}], "maps": [{"map", "drawn", "says"}], "status": "lu" \| "à lire" \| "contesté", "note", "session"}]}` |
| `<zone>/travail/reports/*.json` | the researchers, audited | towns (`/research-find-sources`), and peoples: `{"lot", "peoples": [{"people", "people_qid", "royaute", "roi_500", "roi_qid", "capitale", "capitale_qid", "suzerain_effectif", "de_jure", "witnesses": [{"work", "where", "quote", "file", "date"}], "note"}]}` |
| `<zone>/resultats/comparaison-des-cartes.md` | the session of the zone | a row a place or a limit, a column a map (with the date it really draws), the base, the books, the verdict |
| `noms.json`, `plan-de-dessin.md`, `boucle.json`, `peuples.md` | the scripts, never by hand | the hunt, the drawing plan, the progress, the readable register |
| `carte-a-retoucher.md` | both sessions | where the dev's map contradicts the books — never retouched by us |

**Rules of the documents**: a side of a limit is a `kingdom` of `peuples.tsv` written the same way (else the plan does not tie
it to its territory), or « aucun maître lu » (the Norique riverain in 500); a row or a limit is written only from an audited report; each session appends or edits **its own**
rows; a file rewritten whole is said to the other session at once. Every witness carries **its date** (a Welsh genealogy of
the 10th century is not a witness of 500 — said, never hidden). A map is the weakest witness: a book read that contradicts
it wins, and the map's real date is written beside it.

## The loop — a round, again until the plan no longer moves

1. **Hunt the names** — `outils/py .claude/skills/research-peoples-and-territories/scripts/boucle.py noms <year>` lists every people,
   territory and town met (register, reports, limits, base) and the ones **still open** (no work read). New names come from:
   the maps' legends (each with the date it really draws), Wikidata (`wbsearchentities`, slowly — it answers 429 under a second
   a call), the index of the filed books (the oracle's `search`), the bibliography the dev gave, the works Wikipedia's pages
   cite (`research-bulk-entry/scripts/follow_links.py`), archive.org, Gallica and the BnF (in his Chrome), JSTOR.
2. **Split with the other session** — by region, never the same name twice; say it by `SendMessage`.
3. **Read** — never a team of agents (2026-12-15): the **towns and capitals** by the hunt, `/research-find-sources`'s `chasse.py`
   (`chasse_zone.py` for many lots, three processes at most; a town already in base: the correction mode, `bilan_base.py`);
   the **peoples** and the **limits**, which the hunt does not ask yet, one reader at a time, its report judged by
   `juge_sens.py`. Lots of **peoples** (royalty, king in the year, capital — a
   town is a capital only if a work says it was the seat **at that date**; « aucune attestée » with the works searched is an
   answer), lots of **capitals and towns** (`/research-find-sources` format), and lots of **limits** (the river or relief, the places on
   each side, the witnesses). A reader at its turn limit is resumed, never cut short.
4. **Compare** — the maps of the cartothèque on each limit, cut and enlarged; the table updated; every disagreement handed back as a
   question (to the hunt, `questions-externes.json`, or to the reader). **Challenge** each other's results across the sessions (f5 caught three of a5's on 13/12: Metz « franque en
   500 » stated too strongly, Vannes not fragile, Gradlon taken from a hagiography).
5. **Write the plan** — `boucle.py plan <year>` → `plan-de-dessin.md`: a section a territory — its capital, its king, the places
   it holds in the base and their extent, its limits with their pins, witnesses and maps. `boucle.py progres <year>` appends the
   round's counts to `boucle.json`. Send the dev `plan-de-dessin.md` and `peuples.md` (SendUserFile when he is remote).
6. **Enter** what he validated (`/research-enter-in-cms`, one `ecrire` at a time between the two sessions, each warning before and after):
   the capital as a place and its sheet of the year (`importance: capital`), the towns of the lots. The sheet's holder is the
   **kingdom**, the king kept as written in each line (as the 283 sheets of Spruner-Menke K01 of 500); a people without a kingdom
   holds as the people, fragile — **the kingdom when Wikidata has one, else the people** (proposed by f5 and a5, validated by
   the dev on 13/12 around 0 h 40, his words to f5's session). **Capitals, and the great towns that survived the fall of the
   Empire** (the dev, same evening, via f5): their sheet says `capital` or `large-city` when a work says so at the date — a
   Constantinople left as `city` is a fault. **What is represented or described somewhere is represented** (same): a people or a
   kingdom a book or a map describes (the Rhenish Franks) gets its territory; Shepherd's maps are schemes that serve as a base;
   the bibliography the dev gave comes first. Then the export, once, by one session.
7. **Again** — the round's open names and contested limits are the next round's lots.

## What this skill does not do

- **Draw**: the map is the dev's. The plan says where the limits pass and what pins them; `carte-a-retoucher.md` says where
  his map contradicts the books.
- **Make up a king, a capital or a limit**: an empty cell says « à lire », a searched one « aucun attesté » with the works read.

## Scripts

- `scripts/boucle.py noms|plan|progres <year>` — the hunt, the drawing plan, the progress (`boucle.test.py`, 11 tests; the status
  guard proved by breaking it).
- `../research-bulk-entry/scripts/peuples_md.py <year>` — the readable register (`peuples_md.test.py`).
- The entry: `../research-bulk-entry/scripts/rattrapage.py <year> <zone>`, then a finishing script per run (kingdom as holder, existing sheets
  updated with their lines kept, `meta.path` on every source) — on 13/12 a throwaway in `TMP/gaule-500/finir_saisie.py`;
  **to make a script of this skill when it serves a second year**.
