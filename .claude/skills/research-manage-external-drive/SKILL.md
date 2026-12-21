---
name: research-manage-external-drive
description: Check the historian's external drive (Acer, /Volumes/Acer/atlas-historien) against the model of its tree the dev fixed on 2026-12-13 — walk it, print its tree, list every entry out of the model, every required file missing, every folder left to empty — and bring each deviation to the dev, never fix one alone. Run at the start and at the end of every session (start-session, end-session), and whenever the dev says Acer, le disque, l'arbo, le rangement, « vérifie que tout est en place », « c'est rangé ? ».
metadata:
  author: europe-map
  version: "1.0"
---

# Manage the external drive

> **Disposable work goes to `/Volumes/Acer/atlas-historien/TMP/`, then is deleted** (the dev, 2026-12-13): every
> temporary script, temporary data, trial run, test file — anything thrown away after use — is written under `TMP/`, in a
> folder named for the task, never in a workspace, the repository, the session's scratchpad or the Mac's disk; it is
> deleted as soon as the task is done — `/Volumes/Acer/atlas-historien/outils/vider-tmp <task>`, the one deletion a session may run (a `rm -rf` is denied; the dev, 2026-12-14). What can serve again is archived under a clear name in its home
> (`workspaces/<skill>/`, `atlas et livres/`, `cartes/cartotheque/`).

**Outcome**: the drive is exactly as the model says, or every deviation is in front of the dev with its decision to
take. **Why** (the dev, 2026-12-13, after a day spent tidying weeks of leftovers — 24 GB of `travail/`, folders nobody
could read): _« tu vérifieras que tout est bien en place … ça doit le respecter jusqu'à nouvel ordre. Si une exception
émerge, là on doit décider ensemble. »_

## The model — `scripts/modele.json`

The tree the dev filed on 2026-12-13, **binding until he says otherwise**: the root holds `LISEZ-MOI.md`, `TMP/`,
`atlas et livres/`, `cartes/`, `images/`, `oracle/`, `outils/`, `workspaces/` — nothing else. Each folder names what it
must hold (`required`), what it may hold (`files`, `dirs`), the repeated folders by a pattern (a year `^[0-9]{3,4}$`, a
zone or a book `^[a-z0-9]+(-[a-z0-9]+)*$`), what is free inside (`open`) and what must be empty at the end of a work
(`purge`: `TMP/`'s task folders, a research's `travail/`). Print it: `outils/py scripts/verifier_disque.py --modele`.

**The model changes only on the dev's word**, in the same gesture as the drive: a new workspace, a new folder, a moved
one — the model, the `LISEZ-MOI.md` of the folder and of `workspaces/` are updated together.

## The run — at every start and every end of a session

```
/Volumes/Acer/atlas-historien/outils/py .claude/skills/research-manage-external-drive/scripts/verifier_disque.py
```

It reads, never writes; exit 0 when the drive matches. Three kinds of deviation:

| kind | what | what follows |
| --- | --- | --- |
| **HORS MODÈLE** | an entry the model neither names nor matches | asked to the dev, one at a time: archive it in its home under a clear name, delete it, or change the model |
| **MANQUE** | a required file or folder absent (a book without its `fiche.md`, a research without its `fiche.md`) | written by me when I made the folder; asked when it is not mine to say |
| **À VIDER** | a folder that must be empty at the end of a work (`TMP/<task>/`, a research's `travail/`) | what serves again archived under a clear name, then deleted — the deletion said to the dev, run by him when my session may not (`rm -rf` is refused to it) |

**Say the result in one line of the briefing** (start) or of the closing (end): « le disque externe est conforme » or
« N écarts : x hors modèle, y manquants, z à vider », then the decisions, one question at a time. **Never move, rename or
delete an entry to make the check pass without his word** — that is the exception he decides.

`--arbo [depth]` prints the drive's tree (depth 3 by default), a pattern's many folders folded into one line, each
entry out of the model marked « ← HORS MODÈLE » — to show him where things are.

## Gotchas

- **exFAT writes a `._<name>` twin beside every file** — the check ignores them, a deletion removes them too.
- **`rm -rf` leaves empty folders whose names carry an accent** (13/12: `wiki/fr-Duché_de_Bretagne`, « Directory not
  empty »): exFAT stores the name decomposed. They hold nothing; remove them bottom-up with `os.rmdir`, trying the NFD and
  NFC forms of the path — `rmdir` removes only an empty folder.
- **A `.sparsebundle` is a folder that is one thing** (the oracle's Qdrant image): never walked into.
- **`cartes/cartotheque/` has its own verifier** (`_outils/verifier.py`): this check leaves its inside open.
- **The drive absent → DISQUE ABSENT**, said in capitals, and the research stops.
- Tests: `outils/py scripts/verifier_disque.test.py`.
