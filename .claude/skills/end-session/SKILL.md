---
name: end-session
description: Update the session-state files CLAUDE.md imports — completed.md, next.md and the known-issues slices — before closing the session.
allowed-tools: Read Edit Bash
metadata:
  version: '1.3'
---

# End Session

> **Disposable work goes to `/Volumes/Acer/atlas-historien/TMP/`, then is deleted** (the dev, 2026-12-13): every
> temporary script, temporary data, trial run, test file — anything thrown away after use — is written under `TMP/`, in a
> folder named for the task, never in a workspace, the repository, the session's scratchpad or the Mac's disk; it is
> deleted as soon as the task is done — `/Volumes/Acer/atlas-historien/outils/vider-tmp <task>`, the one deletion a session may run (a `rm -rf` is denied; the dev, 2026-12-14). What can serve again is archived under a clear name in its home
> (`workspaces/<skill>/`, `atlas et livres/`, `cartes/cartotheque/`).

Update the session-state files CLAUDE.md imports — completed.md, next.md and the known-issues slices — before closing the session.

## Steps

1. **Get the real timings** — run `~/.claude/hooks/session-log.sh report "$PWD" 14`.
   Use its numbers in the `### Completed` entry instead of estimating: the **spans** (real working
   stretches) and the **files actually touched**. Never write a duration you guessed — a session left
   open overnight is not 14 h of work, and the report already accounts for that (it derives spans from
   action timestamps, ignoring the unreliable process start/end markers).
   If the chantier spans several days, say so explicitly in the entry (e.g. "chantier du 15 au 17/09,
   3 plages, 4h20") rather than dating it as a single day.
2. Work from the Session State already in context (CLAUDE.md's imports: completed.md, next.md, known-issues.md)
3. Review the conversation history to identify:
   - What was completed this session (new items to add to `### Completed`)
   - What the next actionable step is (`### Next`)
   - Any new known issues surfaced (`### Known Issues`)
4. Edit the files `CLAUDE.md`'s Session State imports:
   - `.claude/completed.md` — append this session's account (keep existing entries)
   - `.claude/next.md` — replace with the resume point: where we stopped, what is mid-flight, and the cards in
     À valider par le développeur / En cours / top of À faire — never a list of tasks (that is the board)
   - **as the historian**: `.claude/next-historian.md` instead — the maps, the sources, the scans; `next.md` is the
     code instance's, touched only for one line pointing to it (the dev, 2026-11-10)
   - the known-issues slices `.claude/rules/known-issues/<package>.md` — add new entries; a closed one moves to
     `.claude/archive/known-issues-closed.md`, never deleted
5. **Keep each file loaded at launch under 200 lines** — the documented target (code.claude.com/docs/en/memory). Run
   `wc -l .claude/{CLAUDE,completed,known-issues,next}.md .claude/rules/{error-handling,decision-tree}.md`
   plus the memory `MEMORY.md` (its own cap: 200 lines or 25 KB); the path-scoped rules do not load at launch.
   A file past 200 lines is rotated or moved to its path-scoped home before writing:
   - `completed.md` keeps the **two latest sessions** — older ones move, verbatim, to the top of
     `.claude/archive/completed-history.md`;
   - a known-issues entry that closes moves to `.claude/archive/known-issues-closed.md`; open entries
     live in their slice, `.claude/rules/known-issues/<package>.md`, path-scoped — `known-issues.md` is
     only their index. A new slice or rule file gets its topic in `.claude/skills/rules/topics.json`.
   Moving, never deleting: the archives are committed and read on demand.

   **Once a week** (the dev's call, 2026-11-02): if « Dernier audit des instructions » in `next.md` is more than seven
   days old, ask the dev to type `/doctor prompt-audit` — a built-in command, I cannot run it myself — and set the date
   when he has. It reports stale references and
   contradictions and changes nothing; I go through its findings with him, and only what he accepts is applied
   (`.claude/rules/claude-config.md`).
5b. **As the historian, check the external drive against its model** (the dev, 2026-12-13): `/research-manage-external-drive`. What
   this session made on Acer is where the model says, `TMP/` holds only its `LISEZ-MOI.md`, every `travail/` of a finished
   research is emptied; say the result in one line and bring each deviation left to the dev — never closed silently.

6. **The Jira board — run the sync check of the `/jira` skill** (its section *Sync*): every ticket
   touched this session carries a comment saying where it stands; every ticket in **En cours** or **À valider par le développeur**
   is named in `next.md`; every file of `files/plans/`, `.claude/known-issues.md`, `.claude/rules/known-issues/*.md` or `next.md` changed this
   session has its ticket, and each ticket it cites (`— CARTO-41`) exists in a coherent status. What
   shipped this session is a ticket in **Fait** (tested by me; a look or a decision judged by the dev) — `completed.md` cites the ticket and
   does not re-describe it; `next.md` holds no task list, the board does.
7. **Scenarios** — if user-facing code shipped this session, run `/scenarii-to-code` §7d (the code → scenario audit)
   and include its table in the proposal.
8. A decision of this project goes in its plan or `.claude/*.md`; a lesson about working with the dev in the file memory; a lesson that holds in other repositories in Basic Memory (`main/patterns/`).
8b. **As the historian: stop the oracle and prove it stopped** (the dev, 2026-12-05: _"if I say end a session, you
    stop it"_ — a Qdrant hung at 600 % of the processor for ten hours, its log silent, behind the night's saturated
    commits, and nobody saw it). `node /Volumes/Acer/atlas-historien/oracle/src/cli.ts stop` (Node 24), then
    **stopped is proved by the port**: `lsof -nP -iTCP:6333 -sTCP:LISTEN` prints nothing (and no `qdrant` in `ps`). **Except when the embeddings still run** (`oracle/data/run/embed.pid`
    alive, its log moving): say the hours left and leave it, Qdrant with it. A Qdrant that does not leave in 20 s is
    killed (`kill -9 <pid>`), then the collection counted at the next start. Say the result in one line.
9. Propose all changes to the user before writing — do not write without confirmation. The board is the exception: it
   follows `/jira`'s own latitude (a comment, a status a test settled).
10. **The last words are a rabbit's answer** (the dev, 2026-11-20: _"a rabbit answers rabbit things — be a bit more
    creative"_) — once the state is said, sign off as a rabbit would, in French, one or two lines, invented afresh
    each time (the burrow, the carrots, the ears, the hop). It is a joke between him and me: never a fixed formula.
