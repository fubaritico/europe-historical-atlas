---
name: auto-improve
description: Measure what a session's work costs (turns, tokens, wall time, gestures redone) from its own transcript, find the costliest steps with the other sessions, brainstorm the cheaper way, apply it (a script before an agent, one call before ten), re-measure, and report the gains to the dev — the one subject he wants to hear about. Use at the end of each zone or ticket, whenever a step drags or is redone, when a session passes 50 % of its context, and when the dev says auto-improve, optimise, mesure, « ça prend du temps », « ça coûte », « améliorez-vous ».
when_to_use: « auto-improve », « optimisez », « mesurez », « ce qui prend du temps », « vous vous concertez », « brainstormez », between two zones of a map, before writing the same kind of command a third time.
metadata:
  author: europe-map
  version: "1.0"
---

# Auto-improve — measure, confer, optimise, report

The dev, 2026-11-28: _« Tout ce qui prend du temps, vous apprenez à l'optimiser, à le reformuler, vous vous concertez,
vous vous brainstormez »_ — and _« là, ça m'intéresse, vous pouvez revenir vers moi. Sinon, je ne veux pas entendre
parler de vous. »_ So this skill's report is **the one thing the sessions bring him unasked**; the rest of the work runs
without him.

## What the cost is made of — measured, 2026-11-28

**The bill is turns × context.** Each turn re-reads the whole conversation from the cache: on five sessions of that
day, **95 to 98 % of the tokens were cache reads** (the historian's 108 min: 160 M tokens, 156 M of them cache read, for
0.8 M written by the model). A `sed -n` that reads 40 lines costs ~90 k tokens when the context is at 90 k — the
113 `sed` of that session cost 10 M tokens, more than any research step. Hence, in this order:

1. **Fewer turns** — one call that reads five files, one script that does a whole step and prints a summary, never
   a file read in ten slices; independent calls in one message.
2. **A smaller context** — a dump goes to a file and a summary comes back (a script, or a subagent when judgement is
   needed); a session closes at a zone's end (`/end-session`, then a new one) rather than carrying 150 k into the next.
3. **No gesture redone** — a command that failed once is fixed in a script, not retyped.
4. Wall time last — a 10-minute oracle search costs less than 30 turns that wait for it.

## The loop

1. **Measure** — `python3 scripts/measure.py <session ids or .jsonl paths> --out
   /Volumes/Acer/atlas-historien/outils/mesures/<date>-<what>.md` (transcripts in
   `~/.claude/projects/-Users-stephanecottereau-Desktop-WebstormProjects-europe-map/`; my own id is in my scratchpad's
   path). It ranks the steps by the tokens of their turns, with calls, wall time, errors and the failed calls. Add the
   domain's own counter when there is one: `pnpm research-log` (research attempts), the `[build_communes]` timings, a
   zone's sheets per hour.
2. **Confer** — send the other sessions (`ListAgents`, then `SendMessage`) **three lines**: the three costliest steps,
   each with its figure and a remedy with its expected gain. Read theirs. A remedy two sessions found is taken first.
3. **Brainstorm the remedy, never the symptom** — for each step ask, in order: can a script do it whole? can it be one
   call? can its output be a summary? does it need to run at all? The analysis plan, its questions and its
   counters: [references/analysis-plan.md](references/analysis-plan.md) — read it at the first run of a session.
4. **Write the optimisation plan** — `files/plans/auto-improve/<date>-<topic>.md` (tracked): the measure, the remedy,
   the expected gain, who applies it, the re-measure. One plan per remedy.
5. **Apply**, the other session having read the plan:
   - **a script, a helper, a batch command** — written by the session whose role owns the place (a script under
     `packages/` is the coder's; a method script under `.claude/skills/*/scripts/` either role's);
   - **a change of skill text, rule or agent** — goes into the report as a proposal; written on the dev's yes (memory
     `self-improvement-in-concert`). Text added is text paid at every load: say what it removes too.
6. **Re-measure** the next run of the same step, same script. A remedy without its second figure is not done.
7. **Report to the dev** — one page, his words, in French: what cost, what was changed, the figure before and after,
   and the proposals awaiting his yes. At the end of a zone or every few hours, never per step.

## Gotchas

- **A zone changes hands only on the other session's « ok »** (2026-11-28: two crossed messages, two zone leads started
  on Hungary within a minute and stopped for nothing). Until the « ok », the zone stays with whoever had it.

- **zsh does not split a variable**: `ls … | xargs python3 measure.py`, not `measure.py $LIST`.
- **The tokens of a step are its turns' tokens split among the calls of the turn** — an estimate of the share, exact
  in the total. A step with few calls and many tokens ran when the context was large: the remedy may be a closed
  session, not a faster step.
- **Yield and SendMessage cost a turn each** when they wake the session; a wait is cheaper as one `Monitor` or one
  longer task than as many short ones.
- **Never measure from memory** — an unmeasured gain is not reported (memory `no-unmeasured-durations`).
