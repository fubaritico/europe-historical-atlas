---
name: research-archive-map-sources
description: File a historical map in the cartothèque of the external disk — <century>/<country>/<the map> with its .txt sheet (title, dates, licence, traceable or not, where it came from) — register it, check it, and enter it in the CMS as a source « Carte », in the same run. Use whenever a map or an atlas is downloaded, given by the dev (a Commons link, a file dropped in a folder), moved, or must be found again — « range la carte », « ajoute ça pour la licence », « télécharge l'atlas », « mets-la dans la cartothèque », « je la retrouve comment ? ».
metadata:
  author: europe-map
  version: "1.0"
---

# Archive a map source — the cartothèque and the CMS, one gesture

> **Disposable work goes to `/Volumes/Acer/atlas-historien/TMP/`, then is deleted** (the dev, 2026-12-13): every
> temporary script, temporary data, trial run, test file — anything thrown away after use — is written under `TMP/`, in a
> folder named for the task, never in a workspace, the repository, the session's scratchpad or the Mac's disk; it is
> deleted as soon as the task is done — `/Volumes/Acer/atlas-historien/outils/vider-tmp <task>`, the one deletion a session may run (a `rm -rf` is denied; the dev, 2026-12-14). What can serve again is archived under a clear name in its home
> (`workspaces/<skill>/`, `atlas et livres/`, `cartes/cartotheque/`).

**Outcome**: the map is on the disk where the dev looks for it, `cartotheque/<century>/<country>/`, its sheet beside it,
listed in the index of every century it covers, in the register, and in the CMS as a source « Carte » — the verifier at
0 errors and `verify_batch.py` OK. Nothing of the run left in `_travail/` but the download script and its log.

**Why this skill exists** (the dev, 13/12/2026): _« arrête de casser les couilles avec ton archivage … qu'on comprend
pas »_ — the old layout (`recul/<span>/<zone>/<level>/`) hid the maps from him. **His layout, his words**: a century,
then a country, then the map and its `.txt`. **And the CMS in the same flow**: _« faut saisir la source directement
dans le CMS, ça fait partie du flow ; respecter cet archivage et synchroniser le CMS »_.

## The layout — never anything else

| what | where |
| --- | --- |
| a map | `/Volumes/Acer/atlas-historien/cartes/cartotheque/<century>/<zone>/<file>` — `500` = the years 401 to 500; past 1700, `apres-1700` |
| a map over several centuries | in the century of **its first year**; each century it covers lists it in its `index.md` |
| its sheet | `<file stem>.txt` beside it — written by `cataloguer.py`, never by hand |
| the licences of a folder | `<century>/<zone>/LICENCE.txt` — written by `cataloguer.py` |
| to find a map | `<century>/index.md`: every map of the century, by country, linked |
| the zones | `europe` (a map of the whole of Europe), `france`, `italie`, `iberie`, `empire-ouest`, `empire-est`, `iles-britanniques`, `scandinavie`, `hongrie-pologne`, `rus`, `balkans-byzance`, `anatolie`, `levant`, `maghreb`, `moyen-orient` |

The level (`1-souverains` · `2-vassaux-directs` · `3-detail`) and the span are **columns of the line**, never folders.
The rule is code: `_outils/commun.py` `dossier_attendu()`; the verifier refuses any other path.

## One map of Commons or Wikipedia — one command (the dev, 13/12: _« t'as une skill pour ça, non ? »_)

```
outils/py .claude/skills/research-archive-map-sources/scripts/ajouter_commons.py <Commons or Wikipedia link, or file name> <start> <end> <zone> [--niveau 1-souverains] [--cms]
```

It downloads the full resolution (an SVG or a PDF as Commons's 2 000 px PNG), writes the line with Commons's licence and
author, runs the catalogue and the verifier, and with `--cms` (the other sessions told first) enters every map the CMS
lacks — essai, ecrire, `verify_batch` — then removes its batch files. The dates and the zone are read from the map's
title. Tried on 13/12 (Eastern Roman Empire 476: 7 sources created, OK 7/7).

## A whole atlas — the run

1. **Download into `_travail/<session>/<source>/`**, by a script that writes the file straight to
   `cartotheque/` + `C.dossier_attendu(line)` and appends one line per map to `_travail/<session>/lignes.tsv` (the
   columns: `_outils/en-tete.tsv`). Copy an existing one, never extend it: `a5-poole/complement.py` (archive.org pages),
   `a7-schrader/classer.py` (a PDF), `a8-quin/telecharger.py` (JPEG 2000 → JPEG).
   A file the dev drops anywhere is filed the same way, then his copy removed **only when it is the same file** (`md5`).
2. **Each line, read from the map's own title**: `debut` and `fin` (negative before our era, never 0), the zone, the
   level, the **licence as the source states it** (Commons: `_outils/commons_meta.py <file name>`; archive.org: the item's
   `licenseurl`/`rights`), and `calquable` — `non` for any NC or ND licence, a scan under copyright, or a Rumsey scan
   (CC BY-NC-SA), as the 78 Rumsey maps already are.
3. **`outils/py _outils/cataloguer.py`, then `outils/py _outils/verifier.py`** — 0 errors, or fix and run again. It
   refuses: an image of 500 px or less on its longest side (800 until 13/12, lowered by the dev for a Commons map of 574 px; a
smaller one is an inset: removed), capitals or accents in a file name, a
   file without a line, two different lines on one fingerprint.
4. **The CMS** — `outils/py .claude/skills/research-archive-map-sources/scripts/sync_cms.py <batch.json>` builds one `create` per
   map the base lacks and one `update` per map that differs (kind `map`, `depictsFrom`/`depictsTo`, licence and version;
   **`citation` = the work and the page, what the reader sees — never a path of the disk**; and the group `meta`, ours:
   `meta.path` = the register's source as it is, `meta.provenance` = the key « Cartothèque : <file> · <page> » then
   traceable or not, the licence as read, the means — CMS-711, the dev's call of 13/12); then, by `/research-enter-in-cms`:
   **tell the other sessions**, `pnpm cms:batch essai`, `pnpm cms:batch ecrire`,
   `python3 .claude/skills/research-enter-in-cms/scripts/verify_batch.py <batch.json>` → « OK n/n ». A rerun sends nothing when
   the base is equal. **Then `pnpm export:content`** and check the year's file: on 13/12 an export broken by 905 paths
   in `url` went unseen for hours (Bourges 500 missing for the dev).
5. **Tidy**: remove from `_travail/<session>/<source>/` the thumbnails, test pages, PDFs of a second copy, one-shot
   scripts, the batch file and its result once verified; keep the download script and its log. The dev's own PDFs on
   his Desktop are his — say a copy is on the disk, never delete them.
6. **Say where it is**: one example path per atlas, the count, the verifier's line, and what was left out and why.

## Gotchas

- **`outils/py` runs a script file, not `-c`**: write the script in the source's `_travail` folder.
- **The disk is exFAT**: every file has a `._<name>` twin — delete it with its file; no symlinks.
- **One page, several maps**: one file, several lines, each with its `page`; the sheet is named `<stem>-<page>.txt`.
  Two identical copies of one page are one file (the migration of 13/12 merged two Duby pages).
- **A Commons licence may be a choice** (HRR 1400: CC BY-SA 3.0, CC BY 2.5 or GFDL): the register keeps Commons's short
  name, the CMS may keep another of the choices — not an error.
- **The map sources are entered without a line citing them** — the dev's call of 13/12 overrides, for the cartothèque,
  `/research-enter-in-cms`'s « a source created is cited by a line of the same batch ».
- **Never `cd`** in a command, absolute paths only (slipped once on 13/12).
- **The old paths** (`recul/…`, `…/1-souverains/…`) are translated in
  `cartotheque/_travail/europe-map-f5/reranger/correspondances.tsv` (1 843 lines, 13/12/2026).
