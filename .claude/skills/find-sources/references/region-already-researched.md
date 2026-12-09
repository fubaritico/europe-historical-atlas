# A region already researched

> Moved out of `SKILL.md` on 2026-12-09, word for word, when the page was cut under 5 000 tokens (Claude Code keeps only
> the first 5 000 tokens of a skill after a compaction). The checklist in `SKILL.md` names each step; this is its detail.

## A region already researched

The base already holds sheets for the region at the date: their quality is not assured. The research is done as
new; the old sheets are judged by it, never the reverse.

1. **Before the setup, count**: `count_sheets.py <year> <west> <south> <east> <north>` (the base, read-only) — the
   region's sheets by what carries their holder (none · a holder with no line, copied from the map · Wikipedia
   alone · a work cited, to re-read) and their existence. Write the counts in the note and say them to him.
2. **Run the research whole** (« The run »). The old holders enter step 8 as hypotheses among the others,
   with no more weight.
3. **Confront, sheet by sheet**, once the note has its holders by district:

   | the works read say | do |
   | --- | --- |
   | the same holder | add the work's line; keep the sheet |
   | another holder | the holder becomes the work's; the old reading stays as a contrary line when it had a source, goes when it had none |
   | nothing | remove a holder that had no line; keep a Wikipedia line but no holder on it; list the place « holder to read » |
   | the place did not exist, or is a duplicate | delete it myself (sheet, then place, then source — `/enter-in-cms`) |

   **Removing a holder empties three fields**, « Tenue par » (`holder_title`) **and** the holder written as text
   (`holderName`, `holderQid`) — with the text left, the sheet is judged on it, copied from the map (the coder,
   2026-11-23, read in `cityVerdict.ts`). The sheet stays on the map, with no country, **red in the Cartographer and in
   `pnpm cities:alerts`** until a sourced holder is entered: wanted, nothing else is erased.

4. **Re-read every old quotation of a work** in its text. Not found word for word: remove the line.
5. **Report in the note**: sheets confirmed, corrected, emptied of their holder, deleted. Then the export,
   `pnpm cities:alerts --map <year>`, the message to the coder.

Region by region, when each is redone — never the whole base at once. Before the first region: ask the coder
what the Cartographer and `cities:alerts` do with a sheet that has no holder.
