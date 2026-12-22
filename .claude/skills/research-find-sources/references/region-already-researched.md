# A region already researched — the correction mode

> Moved out of `SKILL.md` on 2026-12-09; rewritten on 2026-12-15 for the correction mode (the plan
> `files/plans/historian/fiabiliser-la-recherche.md`, § 2–4). The base's sheets are hypotheses, never proofs: a sheet is
> confirmed only by a work read and judged. Triggers: « corrige 1100 », « reprends la base », a zone or a year already in base.

## The correction, in order

1. **The bilan** (read-only): `python3 -I .claude/skills/research-bulk-entry/scripts/bilan_base.py <year> [--toutes]` — every
   sheet that starts at the year classed by what it rests on (no line of a work on the holder, by the district, zone of
   influence « source requise », existence not attested, a homage or a link without source in the chain, a top outside the
   frame, an isolated place, two sheets for one place). It writes, under `<year>/correction/`: `resultats/bilan.md` (the
   measure, to say to the dev), `bilan.tsv`, `lots-ordre.tsv`, and the lots — **one power a lot** (the frame's expected
   polity, else the top of the base's chain), near places together, thirteen at most, the most fragile first.
   `--territoires` (REPO-782): the lots of territories first, `t-<power>-<country>-NN` — the fiefs that hold the year's
   towns, the deepest first, measured on the base's titles until the base holds the « sous l'autorité de » elements (CMS-775, 776);
   their climbs fill the list of the territories already researched for the year, which the research lots share so as never to research the same territory twice, and the lots of towns that follow meet their territory at the first rung (the
   junction). `--toutes`:
   every sheet, a weakness or not (500: all of them). `--refaire`: the lots again, a started hunt's lot kept.
2. **The frame**: `<year>/correction/resultats/cadre.tsv` — the union of the year's zones' frames when there are some;
   else, or when `bilan.md` lists tops outside the frame that the maps do show, written from the cartothèque
   (`/research-find-sources` step 5). No frame, no hunt: `chasse.py` and `chasse_zone.py` refuse.
3. **The hunt**: `nohup python3 -I .claude/skills/research-bulk-entry/scripts/chasse_zone.py lancer <year> correction > …/<year>/correction/travail/chasse-zone-lancement.log 2>&1 &`
   — three lots at most at once, each resumable; the base reaches the strategist as a lead, never the reader, never as an
   answer; the questions follow the weaknesses; then the lots checked against each other, each incoherence a question of
   its lot. `chasse_zone.py etat <year> correction` says where it stands; `travail/chasse-zone/cout.md`, the cost measured
   (said to the dev before the next year).
4. **The deliverable**: `python3 -I .claude/skills/research-bulk-entry/scripts/build_saisie.py <year> correction` — the action
   sheet by sheet, from the judged reports only (the table below), then `rapport_html.py`, the guards, the gate.
5. **The entry**: `/research-enter-in-cms` (`pnpm cms:batch`), then `research-bulk-entry/scripts/count_chains.py` and the bilan again: the
   measure of `bilan.md` redone after each zone corrected.

## What the actions mean (build_saisie.py)

Sheet by sheet, against the works the hunt read and judged:

| the works read say | do |
| --- | --- |
| the same holder | add the work's line; keep the sheet |
| another holder | the holder becomes the work's; the old reading stays as a contrary line when it had a source, goes when it had none |
| nothing | keep the sheet as the base has it (the dev, 2026-12-21: the holder is a bonus, never emptied for want of a reading); list the place « holder to read » in its internal notes |
| the place did not exist, or is a duplicate | delete it myself (sheet, then place, then source — `/research-enter-in-cms`) |

**Removing a holder** (only on the dev's arbitration, never for want of a reading) **empties three fields**, « Tenue par » (`holder_title`) **and** the holder written as text
(`holderName`, `holderQid`) — with the text left, the sheet is judged on it, copied from the map (the coder,
2026-11-23, read in `cityVerdict.ts`). The sheet stays on the map, with no country, **red in the Cartographer and in
`pnpm cities:alerts`** until a sourced holder is entered: wanted, nothing else is erased.

- **Re-read every old quotation of a work** in its text. Not found word for word: remove the line.
- **Report in the note**: sheets confirmed, corrected, emptied of their holder, deleted. Then the export,
  `pnpm cities:alerts --map <year>`, the message to the coder.

Region by region, when each is redone — never the whole base at once. Before the first region: ask the coder
what the Cartographer and `cities:alerts` do with a sheet that has no holder.
