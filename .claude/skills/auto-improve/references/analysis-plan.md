# The analysis plan — what to measure, what to ask

Read at the first run of `/auto-improve` in a session.

## The counters

| counter | where it comes from | what it tells |
| --- | --- | --- |
| tokens per step, calls, errors | `scripts/measure.py` on the transcript | where the bill goes |
| tokens per turn (total ÷ assistant turns) | same | how heavy the context is — above ~100 k, every call is dear |
| failed calls | same, last section | gestures redone |
| research attempts per channel | `pnpm research-log` (journal on Acer) | which channel is slow or fruitless |
| sheets entered per hour, per zone | `saisie.md` of the zone ÷ the zone's span (`/timeline`) | the research-and-entry yield |
| territories drawn per hour, km² per run | `build_communes.py` logs, the map's file | the drawing yield |
| wall time of a step | `measure.py` (call → result), the scripts' own `— N s` | what the dev waits for |

## The questions, per costly step

1. **Is it mechanical?** Then it is a script, run once, printing a summary — never an agent, never a loop of calls.
2. **Is it many small reads?** Then one call, or one script that greps and prints only what matters.
3. **Is its output big?** Then a file on Acer and ten lines back.
4. **Is it redone?** The failure goes into the script (its check, its message), not into a retry by hand.
5. **Is it waiting?** One long wait (`Monitor` with a condition), not many `Yield`.
6. **Is the context the cost?** Close the session at the zone's end; start the next zone in a fresh one with the
   resume point written.
7. **Is it duplicated across sessions?** One session does it, the other reads its result.

## The first measure — 2026-11-28, five sessions

`/Volumes/Acer/atlas-historien/outils/mesures/2026-11-28-sessions.md`. 95 to 98 % cache reads; the historian's costliest
steps were file reads by `sed` (113 calls, 10 M tokens), `grep` (57, 5 M), inline `python3` (33, 5 M), and the
waits (18 `Yield`, 40 min, 3.5 M); `mcp__oracle__recall` failed 10 times (cause to read in the transcript). The coder's: `Read`
(68–114 calls, 6–9 M). First plan: `files/plans/auto-improve/2026-11-28-turns.md`.
