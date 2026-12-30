---
name: cartographer-draw-year-from-maps
description: Draw the whole map of a year (1700 to −100) in the Cartographer from existing maps — general maps first, laid quickly over the whole viewport, checked by shape, shown to the dev; then a more detailed map wherever he disputes a part. Use when a century's map is to be made, redone or assembled, when the dev says a part of a year's map is wrong, or when he gives a map to use.
allowed-tools: Read Write Bash
metadata:
  author: europe-map
  version: "2.3"
---

# Draw a year's map from existing maps

1. General maps give the whole map.
2. The dev reports the disputes.
3. A detailed map settles each dispute.
4. The historian deepens the map with the books, afterwards.
5. An occupation is drawn hatched.
6. Every colour is desaturated, mixed with grey; a colour may be dense (a dark green), never vivid.
7. A drawn map is then lightened: few points at sea, borders at 500 m.

**Priority, in this order**: the whole map quickly → his disputes → nothing else.

## Start here, every time

1. Open the map's `suivi.md`: `/Volumes/Acer/atlas-historien/workspaces/draw-from-plate/<year>/suivi.md`. Absent → copy
   [assets/suivi.md](assets/suivi.md) there.
2. Do the **first unticked step**. Tick it in the file **as soon as it is done**, with its result. One step at a time.
3. He writes about the map → his remark, summed up, becomes a new block of « Passe 2 »; it goes before any other step.

## The steps

| step | how | detail |
| --- | --- | --- |
| 1. the moment | open the Wikipedia page of the period; read its section titles; find the phase that holds the year; follow that section's « Main article » link; read that page whole, its maps included — never a keyword search | — |
| 2. the disk | `cartes/cartotheque/<century>/`, each `.txt`: `debut`, `fin`, `calquable` | — |
| 3. two general maps | different authors: one draws, **the other checks** | « Where to find maps » |
| 4. one map a region | with the country's own divisions when it shows them; nothing found → the general map stays | « Where to find maps » |
| 5. assemble | one run, in the background | « The tools » |
| 6. check the shapes | `formes.py` against the second general map; fix the real faults in **one** more run | « The tools » |
| 7. lighten | `alleger.py` on a copy: the sea first, then the borders at 500 m; only a copy it calls « clean » goes on | « Lightening » |
| 8. install | `cmp` first: he may have touched the map; then the export and the texture | « Before installing » |
| 9. show | a few plain sentences, the weak points first; **then stop** | — |
| a dispute | his page or map is used first; say what the sources say, even against his guess; **replace the whole region**, then steps 7 to 9 again | « The rules » |

The details are in [references/details.md](references/details.md): read only the part named.

## The flowchart — the same steps, chained by n8n

Since 2026-12-30 (REPO-847, `files/plans/cartographer/maps-by-transition.md`) a map is **declined from its neighbour**: a
copy of the nearest map, changed only where the maps of the year show a change, the books afterwards. One pass:
`packages/n8n/scripts/run_flow.sh <year> <starting year>` (n8n in the disk image on Acer, nobody at the keyboard).

| script | does |
| --- | --- |
| `packages/n8n/scripts/flow.py <box> <year>` | one box; prints `{"ok": …}`; the pass's state is `draw-from-plate/<year>/organigramme/etat.json` |
| `packages/n8n/scripts/count_maps.py <year>` | boxes 2 and 3: the maps a region, and the gate (two general maps by different authors, one a region) |
| `packages/n8n/assets/synthesis-regions.json`, `packages/n8n/assets/synthesis-brief.md` | box 5: the five regions, one agent each, and the brief they follow; `flow.py synthese` prepares `draw-from-plate/<year>/` (the starting map, its tree, the list of maps, `synthese/CONSIGNE.md`) |
| `packages/n8n/scripts/apply_synthesis.py` | box 6: the regions' actions → `trace.txt` and `fiches.json` for the year's `dess.py`, then the registry completed |
| `packages/n8n/scripts/cms_sheets.py plan\|record\|numbers <year> …` | box 11, the CMS's part: from the historian's tables in `<year>/validation/` (`identifiants.tsv`, `renommes.tsv`, `noms.tsv`), the sheets to create or link and the elements dated of the year, as `<year>/cms/lot.json` for `pnpm cms:batch`; `record` after `ecrire` (a second `plan` creates nothing twice); `numbers` writes them in the drawn map's registry. A linked sheet that does not cover the year is said |
| `packages/n8n/scripts/build_workflow.py` | writes `packages/n8n/workflows/map-flowchart.n8n.json` — generated, never edited by hand |

The boxes that draw, check, date, validate and install are the year's own scripts, `organigramme/<box>.sh`: copy those of
900 (`draw-from-plate/900/organigramme/`) and change the year.
