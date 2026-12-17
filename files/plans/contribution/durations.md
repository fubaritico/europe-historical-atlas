# The effective duration of what is entered — the timelines of territories and cities

> Agreed with the dev on 2026-12-17, to do soon, not now: first the debugging, the debt, his tests and his small things
> (_"the data is what is central in what we do"_). Ticket: see the board (Backlog).

## Context

- The base is entered **year by year** today (2026-12-17): 37 243 city sheets, all at one year; 2 366 of 2 370 links at one
  year; 1 598 of 2 843 titles with a duration (a reign); 7 of 2 036 territories with dates of their own.
- So a map of a year not researched (1410) has no chain and an empty import list (CARTO-736).
- The stand taken so far, the dev's call: each year is a separate map in the Cartographer. That does not change.
- **The dev's call, 2026-12-17 — option B**: every entry says its own duration, from its sources. A territory and a city have
  a **timeline**: the sequence of those who held them, from their appearance to their disappearance.
- The sheets entered at one year are **converted** into sheets with a duration, and **renamed**: « Bourges 1100 » →
  « Bourges, 1089–1101, Eudes Arpin ».
- The hierarchical chains stay what they are: an aggregation computed at reading, never stored.

## What exists and serves

- A city sheet has a start **and** an end (`historicalDateField`, `packages/cms/src/collections/PlacePeriods.ts`), and two
  sheets of one place that overlap are refused (`refuseOverlap`, same file).
- A sheet's name is written by the server: `sheetTitle(placeName, date)` (`packages/cms/src/fields/sheetTitle.ts`) — without
  the holder yet.
- The export already writes sheets over several years (`spans.json`, `splitContent`, `sheetsOfYear` in
  `packages/core/src/data/yearContent.ts`) and reads those covering a year (`dateCoversYear`).
- The titles carry their duration in the base (`titles.date_*`); the export does not write it (`ContentLinkTitle`,
  `packages/core/src/data/contentFormat.ts`).
- The territories have `existsFrom` / `existsTo`, written in the export (`register.json`).

## The steps

1. **The export writes the titles' durations.** `ContentChainTitle` / `ContentLinkTitle` gain `date`; `toContentChain` and
   `toContentLinks` write it; `territoriesOfYear` counts a territory one of whose titles covers the year. No entry needed.
   Effect: the import list of 1410 fills with the territories a title covers in 1410.
2. **A sheet's name carries its duration and its holder.** `sheetTitle` becomes « Place, start–end, holder » (the holder: the
   sheet's title, else the name written in clear); `pnpm retitle` renames the existing sheets. A sheet at one year keeps
   « Bourges 1100 » until it is converted.
3. **The proposed duration, by script.** For each sheet at one year whose holder's title has a duration: the proposed
   duration is the stretch of the title that holds the sheet's year, cut where a neighbouring sheet of the same place begins.
   Output: a table to read (sheet, year, holder, proposed duration, neighbouring sheets), on the historian's disk. **The
   script writes nothing in the base.**
4. **The conversion, by the historian.** He confirms each duration with a source (`/find-sources`) and enters it with
   `cms:batch` — a source line for the duration. A sheet without a confirmed duration stays at one year. The links get their
   durations the same way (often the vassal title's).
5. **The territories dated.** Appearance and disappearance entered on the territory (`existsFrom` / `existsTo`), first for
   the peoples and tribes of 500, which often have neither city nor title.
6. **Reading at any date.** The atlas and the Cartographer (cities, chains, import) read « who holds what at this date » from
   the durations; a map of 1410 has its cities and its chains.
7. **Uncertainty shown.** A sheet read outside its confirmed duration — an old sheet at one year, read for another year — is
   never shown as certain: the blur of the uncertainty system (`files/plans/evidence-system.md`). The rule is decided with
   the dev at that step: is it read at all, and how far.
8. **The timeline visible.** In the CMS, a territory's page lists its titles by date (its successive dukes, the gaps shown);
   a place's page lists its sheets by date (its successive holders). A view, nothing more stored.

## Rules that hold at every step

- Nothing invented: a duration comes from a source; a gap stays a gap, shown.
- Two sheets of one place that overlap: said (`refuseOverlap`); two divergent readings kept, never one chosen in silence.
- Every migration proved on a copy of the base; the historian told before.
- The new terms (« chronologie », « durée effective », « fiche convertie ») go to the glossary.

## Verification

- Step 1: tests of `toContentChain`, `toContentLinks`, `territoriesOfYear`; a map of 1410 in the Cartographer shows a
  non-empty import list.
- Step 2: test of `sheetTitle`; `pnpm retitle` on a copy of the base, names read.
- Step 3: the script run on a copy, the table read on Bourges 1100 (« 1089–1101, Eudes Arpin »).
- Step 6: a converted city appears on the map of every year of its duration, and on no other.
- At every step: type-check, lint and tests of the packages touched; `/review`; a commit per ticket.
