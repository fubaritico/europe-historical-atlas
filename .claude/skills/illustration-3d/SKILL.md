---
name: illustration-3d
description: Keep the 3D illustrations of cities (plans-reliefs rendered in Blender) in their one tree, files/resources/illustration-3d/ — start a scene for a city at a year from template/, run a Blender render, name and file the kept renders, empty work/, move what serves several cities to common/, check the tree. Use whenever a city is to be modelled or rendered in 3D, and before writing any file of such a scene.
when_to_use: « illustration 3D », « plan-relief », « Blender », « un rendu », « une vue de Paris », « nouvelle ville », « nouvelle année », « range les rendus », a city and a year to render, EHA-706.
argument-hint: "[city] [year]"
metadata:
  author: europe-map
  version: "1.0"
---

# Illustration 3D

The outcome: every file of a 3D illustration sits where the tree says, so that any city at any year is found the same
way. The tree and its rules are in `files/resources/illustration-3d/README.md` — **read it first**, it is the model;
this skill is how to keep to it. Decided by the dev on 2026-12-20.

## The order of a city (the dev, 2026-12-21)

> _« Pour toute ville qu'il y a à faire, il nous faut une carte. Si elle n'existe pas, faudra que je te la fabrique,
> sinon tu n'es pas capable de te figurer une implantation. »_

1. **A map first**: no city is laid out without one; when none exists, the dev makes it — never an implantation
   imagined.
2. **The topography**: the fields and the ground's uses, the forests, the relief (Paris 1200: Michel Huard's plans in
   vector PDF — its tints read as heights, its legend as grounds, its strokes as streams; the woods of the Cassini map,
   IGN/BnF tiles).
3. **Then the streets, the walls, the landmarks** — a landmark is a real building, after its plans and photographs,
   never placed procedurally.
4. **The houses last**, along the streets of the map.
5. Then views — of several cities, in time.

## Constraints, and why

- **Nothing of it goes into git**: the whole tree is under `files/resources/`, ignored. The scenes weigh ~100 MB each
  and sources are in copyright. Never add an exception to `.gitignore` for it, never copy it into `files/spikes/`.
- **A scene is a city at a year**: `cities/<city>/<year>/`, made by `tree.py new`, never by hand — so it has every
  folder of `template/` from the start.
- **One Blender at a time**: two renders together run the GPU out of memory. `pgrep -l -i blender` before launching.
- **Never edit `scene.py` while a batch of renders runs**: each view starts Blender again and re-reads it.
- **Not everything is kept** (the dev: « sinon on va se retrouver avec 50 millions de trucs »): a run writes into
  `work/`; only the renders the dev keeps go to `renders/v<pass>/`; `work/` is emptied once the pass is closed —
  each deletion named to the dev first (`CLAUDE.md`: look at the target before deleting).
- **History is read on the dev's plans, never from memory**: before placing or shaping a monument, read the plans he
  gave; if they are not where the scene's `README.md` says, ask him where they are.
- **A map in copyright stays in `sources-private/`**; nothing rendered from it is published as it stands.

## Start a scene

```sh
python3 -I .claude/skills/illustration-3d/scripts/tree.py new <city> <year>
```

Then fill its `README.md` (sources and their licence, what is made up) and copy the nearest `scene.py` as a start.
Add the year to `cities/<city>/README.md`.

## Render

From the repository's root, the output into `work/`:

```sh
Y=files/resources/illustration-3d/cities/<city>/<year>
/Applications/Blender.app/Contents/MacOS/Blender -b --python $Y/scene.py -- <map> $Y/work <width> <samples> <sun> <exposure> --views=<a,b>
```

The arguments of each scene are in its `README.md` (Paris 1200: `640 16` is a 40 s trial, a full panorama ~5 min).
Run it in the background, and look at the image before showing it to the dev.

## File a kept render

Name: `<city>-<year>_vue-<view>_soleil-<where>_v<pass>.png`, moved (`mv`) into `renders/v<pass>/`. The saved scene of
the pass: `scenes/<city>-<year>_v<pass>.blend`. To hand renders to the dev: a copy in a folder on his Desktop
(`~/Desktop/<city>-<year>-rendus/`), or his Google Drive if he is on another machine.

## Shared code

A function written a second time for another scene moves to `common/lib/` (Blender) or `common/tools/` (reading a map,
measuring renders), and both scenes import it from there.

## Verify

```sh
python3 -I .claude/skills/illustration-3d/scripts/tree.py check
```

It lists every deviation (a missing or extra folder, a badly named render or scene, files left in `work/`) and exits 1
if any. Run it after every filing and at the end of a session on a scene; say its last line to the dev.

## Gotchas

- `renders/earlier/` in Paris 1200 holds the views of 2026-12-19 made before the naming; `check` does not name them.
- Blender writes a `.blend1` backup next to each saved scene: it belongs in `work/`, not in `scenes/`.
- `scene.py` reads every path from its arguments: moving a scene needs no edit of the script.
