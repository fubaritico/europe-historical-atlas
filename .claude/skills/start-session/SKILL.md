---
name: start-session
description: Gather all necessary written context from the previous session. Use at the start of a work session to reload state and relevant rules.
allowed-tools: Read Bash
metadata:
  version: '1.3'
---

# Start Session

Gather all necessary written context from previous session.

## Steps

1. **Situate yourself in time FIRST** — run
   `~/.claude/hooks/session-log.sh report "$PWD" 14`
   It reports the work **spans** (real working stretches, derived from action timestamps) and whether
   the current **chantier** is still open or was interrupted. Read it before anything else:
   - **Chantier EN COURS** → this is a _continuation_, possibly spanning several days. Do NOT reopen
     from scratch: pick up the thread, and say what was being done in the last span.
   - **Interruption longue** → the dev has likely forgotten the context. Brief them on where things
     stood _before_ proposing any work.
     A `SessionStart` hook already injects a short version of this automatically; the report adds the
     per-span detail and the most-touched files.
   - **Read the report whole — never through `tail` or `head`** — its first lines carry « Maintenant » and the
     chantier's state, and **compare « Maintenant » with `date` and the environment's date** before saying how
     long ago the last session ended. The hook's injected line can be stale (written at a `/clear` the night
     before).
2. **Take the role** — the argument names it (`/start-session historian`, sent by the agent file
   `.claude/agents/<role>.md` as the session's first prompt), or the dev's sentence does (« commence une session en
   tant qu'historien »; the hook `session-role.mjs` notes it for this session alone, for the guard and the status line, and hands
   the page over); none named means `coder`, the project's default (the dev, 2026-11-11). **Read `.claude/roles/<role>.md` whole** and hold to it: what the role does, what it does
   not, its tree. Say the role in the first line of the briefing.
   Then work from the Session State already in context (CLAUDE.md's imports: completed.md, next.md, known-issues.md).
   **As the historian**: read **also** `.claude/next-historian.md` — the maps, the sources, the scans; `next.md` stays
   read, for what the coder is doing (the dev, 2026-11-10).
   **As the historian, the external drive is checked against its model, first** (the dev, 2026-12-13): `/research-manage-external-drive`
   — `outils/py .claude/skills/research-manage-external-drive/scripts/verifier_disque.py`; say in one line of the briefing « le disque
   externe est conforme » or « N écarts : x hors modèle, y manquants, z à vider », and each deviation is decided with him.
   **As the historian, the oracle is started and proved answering** (the dev, 2026-12-05: _"if I say start a session,
   you start it"_; the hook `oracle-session.mjs` launches it detached and says nothing when it fails — on 04/12 a
   Qdrant hung for ten hours at 600 % went unseen). `node /Volumes/Acer/atlas-historien/oracle/src/cli.ts start`
   (Node 24; idempotent). **Started is proved by the port and the answer together**: `lsof -nP -iTCP:6333 -sTCP:LISTEN`
   shows `qdrant`, **and** `curl -s -m 3 -o /dev/null -w '%{http_code}' http://127.0.0.1:6333/readyz` gives 200 — a hung
   Qdrant keeps the port without answering. Then `…/collections/passages`: status green, its `points_count`. A Qdrant
   that holds the port without answering is stopped (`stop`, then `kill -9` past 20 s) and started again. Then the index against the archive: `region_gate.py` (step 5) names the books not indexed — `index build`
   at once. Say it in one line of the briefing: « l'oracle répond, N passages, M livres hors index ».
3. **Load the rules of the subjects `### Next` points to** — `/rules` with those topics (most rules are
   path-scoped and the prompt hook names the rest; no need to ask the dev which files)
4. Say in one line which rules are loaded, so the dev can name what is missing
5. **Check that Atlassian's MCP answers, every session, unasked** (the dev, 2026-11-20: _"it should be a reflex"_) —
   the board is reached through it alone. The proof is a read that returns: the first JQL search of this step. **Say
   the result in one line of the briefing**, whichever it is — « le MCP d'Atlassian répond », or that it does not, with
   the remedy: `/mcp`, where he signs in again (nobody else can). Never announce the board from `next.md` when the
   read failed. **A server « still connecting » at launch is not a failure**: load its tools by `ToolSearch`
   (`select:mcp__atlassian__searchJiraIssuesUsingJql`), which waits for it; only a search that finds nothing, or a
   read that errors, is said as a failure.
   **Then read the Jira board** — `/jira` skill: « À valider par le développeur » and the top of « À faire », then its sync check. Tell the dev, in two lines,
   what waits on him in **À valider par le développeur** and what tops **À faire**: the board is the list of tasks, `next.md`
   only the resume point.
6. **The monthly version check** — read « Dernier contrôle des versions » in `next.md`. Over a month old (or absent):
   say so in one line and propose `/repo-version-manager check`; it runs only if the dev says yes.
7. Remind the user of the next step from `### Next` in CLAUDE.md, framed by the elapsed time from
   step 1 (e.g. "on reprend le chantier d'hier" vs "ça fait 2 mois, voici où on en était")
