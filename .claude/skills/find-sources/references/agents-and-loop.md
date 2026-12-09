# Agents and the loop

> Moved out of `SKILL.md` on 2026-12-09, word for word, when the page was cut under 5 000 tokens (Claude Code keeps only
> the first 5 000 tokens of a skill after a compaction). The checklist in `SKILL.md` names each step; this is its detail.

## Agents

**Ten agents by default, decided at the start, then no human step until the end** (the dev, 2026-11-23 evening: _"10
by default… decided at the very start so that there is no more human intervention after"_ — it replaces the scale of
the same afternoon). Another number only if his request names one. Measured cost: ≈ 0.3 % of his week per lot with the
agent of 13/11; the rewritten agent (60 turns) is measured on its first lot and said in the journal. **Unattended**:
the first lot runs alone and **I** check it in its files — it opened the library, looked at maps, followed links, found
books (`worksFound`); if so the others start, ten at a time at most; if not, the run stops and the report says why. A
case it cannot settle goes to « J'AI BESOIN DE TOI » and the others go on; emptying `travail/` waits for his word in
the morning. Research on Opus (`subagent_type: "source-researcher"`, lots of 10–15 places); the entry is one
`pnpm cms:batch` run, no agent (`/enter-in-cms`). I re-check every quotation an agent brings. An agent saves the texts it reads in its lot's folder
(`<year>/<zone>/travail/<lot>/sources/`) and files each work it finds in `ouvrages/` at once (`archive.py work`), so
the lots running beside it find it; I check the filed works at the lot's end.
Detail and costs: `references/rules-in-full.md`, « Agents ».

## The loop — rounds until the questions are answered (the dev, 2026-11-23: _"write the loop… like a review"_)

The pattern of `/review`: rounds, each checked, bounded, and at the end a deliverable — **`resultats/saisie.json` and
`saisie.md`, the data to enter in the CMS** (`build_saisie.py`), never only reports.

- **Round 1 — research.** The lots, ten agents (`source-researcher`). Each report re-checked by me, then
  `build_saisie.py`.
- **Between rounds — the state.** `loop_state.py <year> <zone>` lists **the open questions** (a sheet with no holder, an
  existence unknown, a divergence not settled, a holder on one fragile witness) and **the book queue**
  (`travail/a-lire.jsonl`: every book an agent wants read, with the question it answers and where it can be had).
- **Round 2 and after — reading and digging.** For every open question with a book that can be had: a reader
  (`book-reader`) per book, ten at a time; a question with no book left: a researcher on that question alone, the
  ladder from its last rung. A book behind a door (loan, BnF, JSTOR): read by me in his Chrome, when he is logged in.
  Each round ends with `build_saisie.py`: the deliverable grows round by round.
- **Talking while they work.** An agent writes to me (`SendMessage` to `main`) when it is stuck — a rung failed and it
  wants more turns, a book it cannot open, a reading it cannot tell apart — and when it finds a fact that settles
  another district. I answer at once: more turns or a book granted, a pointer to a work already filed, or « stop and
  list it ». A fact that settles another lot is sent to that lot's agent while it runs (as the Danishmend of 1100,
  read in Mélikoff, settles every Danishmendid town).
- **When it stops** — whichever comes first: **no open question left**; **a round that moved no question** (the books
  queued were read and the ladder climbed, nothing more to be had); **three rounds**; **the night's budget** (his share
  of the week, said at the start; ten agents by default). A divergence kept beside a most probable reading is a result,
  not an open question. `loop_state.py <year> <zone> <round>` says which, in the journal.
  The last `build_saisie.py` is the deliverable; what stays open is one French page, « J'AI BESOIN DE TOI », each case
  with the rungs climbed and the books that would answer.
