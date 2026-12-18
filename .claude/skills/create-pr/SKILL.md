---
name: create-pr
description: Open a pull request on GitHub for work of this repository in two actions — create a local branch named after its ticket, then push it and create the PR against main. Use when the dev says « crée une PR », « ouvre une pull request », « mets ça sur une branche », create-pr.
argument-hint: "[TICKET-123] [short-slug]"
disable-model-invocation: true
allowed-tools: Bash(git:*) Bash(gh:*)
metadata:
  author: europe-map
  version: "1.0"
---

# Create PR

Two actions, in this order, each said before it runs (cause, reason, action — `CLAUDE.md`). The repository is
`fubaritico/europe-historical-atlas`, public; the base is always `main`.

## Action 1 — the local branch

1. `git status` and `git rev-parse --abbrev-ref HEAD`: say what is in the tree and on which branch we stand.
2. The branch name: **the ticket in lower case, then a short slug based on commitlint**:
  **kind**: build|chore|ci|docs|feat|fix|perf|refactor|revert|style|test.
  **scope**: carto|atlas|cms|core|repo.
  **number**: number of the ticket in JIRA.
  **slug**: ticket title as a slug.
  Ex: feat/carto-736-importer-dans-la-carte-au-choix-les-pays-contribues-dans-le-cms, fix/atlas-735-en-1100-de-pres-les-duches-n-ont-plus-la-bande-de-bord-des-vassaux
  **IMPORTANT**: If a branch name doesn't meet these conditions, rename it before submitting it as a PR if already on remote, delete it remotely and rename and push it again.
3. `git switch -c <name>` — from the current commit; the uncommitted changes follow the branch.
4. The commits go through `/commit` (its format, files staged by name). Nothing is committed here
   that `/commit` would not commit.

## Action 2 — the PR, created and sent

1. **No push while a CI deploys**: `gh run list -L 1` first; a run in progress on `main` → wait for it.
2. `git push -u origin <name>`.
3. `gh pr create --base main --head <name> --title "<title>" --body-file <file>`:
   - **title** — the header of the branch's main commit, in `/commit`'s format: `feat(carto): 736-<ticket-title-slug>`;
   - **body** — a file in the scratchpad (never a heredoc in the command): what changes, the ticket, how it was tested,
     and the attribution lines the session gives for pull requests.
4. Give the dev the PR's URL; put it in the ticket's comment (`/jira`).

## Constraints

- **Never merged by me** — the dev merges.
- **Never `--no-verify`**.
- **An unpatched vulnerability is never described in the PR** — the repository is public (`CLAUDE.md`).
- A PR already open for the branch (`gh pr list --head <name>`) → no second PR; push to it.

## Verify

`gh pr view <name> --json url,state,baseRefName,headRefName` — state `OPEN`, base `main`, head the branch.
