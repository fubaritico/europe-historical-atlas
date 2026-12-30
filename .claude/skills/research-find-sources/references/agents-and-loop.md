# The loop

> Rewritten on 2026-12-15: the loop is a Python script, `research-bulk-entry/scripts/chasse.py`, not agents messaging each other.
> The researcher agents stopped when their turns ran out (60), and their chains stopped with them: in 1100–1400 the map
> showed enclaves that never were. `chasse.py` holds the loop in files; a model is only called for one bounded step.

## One round of `chasse.py lancer <year> <zone> <lot>`

1. **The strategist** (a model) reads the open questions, what was searched, what came back, the rungs of the ladder
   not climbed yet (`ladder.md`), and proposes searches. Its memory is a key to search, never a proof.
2. **Python searches the oracle's index** (`oracle/data/oracle.sqlite`, read-only) under every spelling of each clue
   (`chasse_noms.py`: Wikidata's labels, OCR forms, Latin and German endings as prefixes, two names close to each other),
   the books of the century first, primary sources first; a short name (« Die », « Apt ») is searched in the books of the
   century and close to its region. It adds the pages to read again (before and after a passage that gave a hint).
3. **The reader** (a model) reads the passages, every open question of the lot in view: answers with their quotation, the
   names met (people, places, peoples, institutions, authors), other spellings, works the notes cite, leads.
4. **Python checks each quotation** in the book's text (word for word; OCR line-end hyphens and a sentence running on to
   the next passage tolerated) and **the judge** (`juge_sens.py`) reads its meaning, alone: the territory's support (the
   place exists, it depends on that territory) and beside it the bonus of the persons (holder, nature of the bond). Its
   word is a remark kept on the answer, never a refusal (the dev, 2026-12-21); an answer, full or partial, closes its
   question. The one answer dropped: a quotation not found in the book, said in `journal.md`.
5. **The names become clues** for the next rounds; a work cited is looked for on the disk (read next round) or queued in
   `travail/a-lire.jsonl`; a new spelling sends the subject's search again.
6. **The chain climbs**: an answer that names a holder opens « of whom does he hold, in fact? », until a territory of the
   frame (`cadre.tsv`). A top said sovereign outside the frame is kept as read, marked « hors cadre »; a place landing on
   another territory of the frame than its maps expect is kept as read too: no second work is asked (the dev, 2026-12-21).

The reader's gestures, kept on one card per place (`travail/chasse/<lot>/fiches/<lieu>.md`): the highlighted sentence
(checked, judged); a margin note on every passage read, useful or not (a crossed-out passage never comes back for that
place); the bookmarks, the page before and after, and the page left « for when we look for <name> »; the book's own
index, for the books that already helped; a book without one (six in ten on the Acer) opened by its table of contents
(the chapters whose title names the place or holds the year, their pages looked through for the name), then searched in
its text; a contradiction written and asked as soon as it arrives.

When no question is open, the hunt writes `travail/reports/<lot>-chasse.json`, audits it (`audit_lot.py`) and judges it
whole (`juge_sens.py`, with the coherence of the year); every error becomes a question and the rounds go on. A question
is « inconnu » only after two rounds with nothing new and the five rungs climbed: that is an answer, said with its rungs.
A rung is climbed only when something was looked through: a book with no passages and no text climbs nothing.

## Correcting the base, many lots at once (2026-12-15)

- `bilan_base.py <year> [--toutes]` reads the base (read-only), classes every sheet that starts at the year by its
  weakness (no line of a work on the holder, by the district, zone of influence, existence not attested, a homage or a
  link without source in the chain, a top outside the frame, an isolated place, two sheets) and writes the lots of
  correction under `<year>/correction/` (`resultats/bilan.md`, `lots-ordre.tsv`, the year's frame): one power a lot,
  near places together.
- `chasse.py` hunts a lot of correction (`"mode": "correction"`): what the base says is a lead for the strategist,
  never an answer; the questions follow the weaknesses; the holder is always asked. No frame, no hunt.
- `chasse_zone.py lancer <year> [<zone>]` runs the lots as processes, three at most, resumable, then checks the lots
  against each other (a title with two holders, a district under two sovereigns, a power no neighbouring lot knows);
  each incoherence goes back to its lot as a question. `cout.md`: the cost measured, projected on 1100-1400.

## The agents left

- `book-reader`: fetches and files a free book queued in `a-lire.jsonl` (`archive.py work`); then `catalog build` and
  `index build` in the oracle, and `chasse.py lancer` again.
- The historian: the BnF, JSTOR and Gallica in the dev's Chrome; the gate (`region_gate.py`), the entry, the teardown.
- `source-researcher` and `source-auditor`: kept for a question the hunt cannot reach (the open web), never as the loop.
  Their reports are judged by `juge_sens.py` like the hunt's (`source-auditor`, check 6).

## Never

- No agent spawns agents (the multi-zone run of December 2026: leads with their own teams; nothing came back usable).
- Never more than 3 hunts at once (the oracle and the model are shared).
