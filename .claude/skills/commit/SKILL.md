---
name: commit
description: Write and make a conventional commit for the current changes, once the dev has tested them. Use when committing code, creating a git commit, or finalizing a set of changes.
allowed-tools: Bash(git:*)
metadata:
  version: "1.0"
---

# Commit

Write and make a conventional commit for the current changes — **after the dev has tested them** (the Definition of
Done in `/jira`, step 6). Push only when he asks.

## Steps

1. Run `git status` to see changed files
2. Run `git diff --staged` and `git diff` to analyze all changes
3. Identify the scope based on changed files:
   - `packages/atlas/src/{scene,camera,controls,picking,ui}` → that folder's name; `atlas` across several
   - `packages/core/src/data` → `data`; `packages/core/src/editor` → `editor`; the rest of core → `core`
   - `packages/cartographer/**` → `cartographer`
   - `packages/cms/**` → `cms`
   - `packages/atlas/public/years/**` → `data`
   - `packages/eslint-plugin-eha/**` → `lint`
   - `files/plans/**` → `plans`
   - root config, CI, `.claude/` → `repo`
   - Multiple areas → use the most impacted scope
4. Generate a conventional commit message
5. Show the message and the files, then commit (staged by name); the hash goes in the ticket's comment

## Rules & format

The commit name: **the ticket in lower case, then a short slug based on commitlint**:
**kind**: build|chore|ci|docs|feat|fix|perf|refactor|revert|style|test.
**scope**: carto|atlas|cms|core|repo.
**number**: number of the ticket in JIRA.
**slug**: ticket title as a slug.
Ex: feat(carto): 736-importer-dans-la-carte-au-choix-les-pays-contribues-dans-le-cms, fix(atlas): 735-en-1100-de-pres-les-duches-n-ont-plus-la-bande-de-bord-des-vassaux
**IMPORTANT**: If a commit name doesn't meet these conditions, rename it before pushing it, if already pushed amend and push force.
When added on a PR, several commit are allowed but not recommended, please try to amend before pushing, or ask for a squash on the remote.
**A flat tree, always** (the dev, 2026-12-21): `pull.rebase` is `true` in his global config, so **`git pull origin main` on the
branch before every push**, and again before saying a PR is ready to merge — `main` may have moved since the branch was cut
(PRs #16 and #17, cut before #14 and #15 were merged, crossed the graph). A PR is never handed over behind `main`.

- Subject: lowercase, no trailing period, max 100 chars total
- Body: bullet points for non-obvious changes
- Never skip pre-commit hook (runs typecheck + lint + test automatically)
- One feature per commit — do not accumulate unrelated changes
- Stage specific files by name, never `git add .` or `git add -A`
