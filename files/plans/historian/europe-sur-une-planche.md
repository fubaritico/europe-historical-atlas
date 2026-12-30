# The whole of Europe on one plate — the chain that draws a year's sovereigns (2026-12-10, 1400)

> Written the evening it was built (europe-map-33, historian), at the dev's order « Documentation ! ». Words are in `files/plans/glossaire.md`
> (planche de base, calage conique, repère de contrôle, reprojection, contour imprimé, classement par teinte, morsure en mer, enclave anglaise,
> assemblage, aperçu non joint, jonction des frontières). All scripts: `.claude/skills/draw-from-plate/scripts/`, each with its `.test.py`
> (run: `/Volumes/Acer/atlas-historien/outils/py <module>.test.py`). Work files: `/Volumes/Acer/atlas-historien/workspaces/draw-from-plate/europe-1400/`.

## What the dev asked, in his words

- **All the countries together, in ONE map, in the Cartographer's projection (Web Mercator)** — not country by country; the joins are made once.
- **A clean drawing, not exact borders.** Optimising the cleaning algorithms is the point.
- **Show what is chosen at every step** (« si moi je vois rien, on rentre dans le même délire qui a duré des mois »). Every step below ends in a picture.
- **Nothing is drawn in the Cartographer**: the historian prepares the drawing that will be projected there.
- **The order**: (1) choose the plate, (2) reproject it, (3) clean it, then the states one by one, then the vassals, then the cities.
- At sea a state bites **perpendicular to the coast**, a clean band; a country's frontier is a **clean line from a real map of the country**.

## The chain, in order

| # | step | script | what it writes | how it is checked |
| - | ---- | ------ | -------------- | ----------------- |
| 1 | calibrate the plate by one cone | `caler_conique.py <spec> <out> --overlay <png>` | `cone-<plate>.json`, the graticule drawn on the plate | landmarks read by eye, error in km (never fitted) |
| 2 | reproject it into the window | `reprojeter_planche.py <cone> <png> --crop=-14,30,50,72 --px 2600 [--under <plan.png>]` | the plate in Web Mercator | meridians must be vertical: measure where the printed ink runs |
| 3a | a state the plate outlines (the Empire's red line) | `extraire_contour.py <plate> <out> --cone <cone> --seed=lon,lat --tol 90 --close 6` | the ring in (lon, lat) + area | a proof picture, zoomed on three areas; **a gap stops it** |
| 3b | a state the plate only tints (France) | `classer_teintes.py … --green-margin 8 [--with-peach] --close 14` | ring + area | proof picture; its edge is ragged: **control, not drawing** |
| 3c | a state drawn from a real map | `france_propre.py <spec>` | the state's land from Natural Earth, minus the neighbours' outlines, minus the enclaves, sea shared by `mordre_mer.py` | picture; no overlap with the neighbour by construction |
| 4 | small zones in true km (a band, a disc) | `zones_km.py <spec> <dir>` | one ring per zone | a zone in two pieces is refused |
| 5 | put the states in one plan | `assembler_plan.py <spec>` | `territories.json` + `registry.json` in the Cartographer's format | **stops if an added state overlaps another** |
| 6 | draw it | `rendre_plan.py <plan dir> <png> --crop=… --px 2600 --line 1` | the plan over the atlas's relief | the dev looks |
| 7 | set every place of the CMS against it | `projeter.py <spec>` (for now Iberia only) | `confrontation.*`, `cadre-lieux.tsv` (both with `lieu_id`) | agree / disagree counts |

## Measured, 2026-12-10 (Poole 1902 plate 7, « Europe in 1360 », 4045 × 3000 px)

- `caler_grille.py` (line by line) **fails** on this plate: the graticule is hair-thin under the tints, the meridians lean from −0.7 to +0.45;
  the search caught coasts and rivers (error 250 to 1400 km). Kept for plates with a clean grid (Poole's Iberia: 0.8 km).
- The cone: **66 km mean, 116 km worst (Baghdad) on 14 landmarks read by eye** — an upper bound (the eye is ±30–60 km). Meridians in the north
  are straight to 2–5 px (4–10 km); **in the south they cannot be measured** (the grid is hidden).
- The Empire's outline: 674 points, 885 000 km². The printed line has real gaps (the Baltic coast, Emden): closed by 6 px, the join is a straight chord of
  10–20 km there. A first attempt with a wide colour tolerance took the Habsburg tint for the line and cut Austria: it was dropped.
- France by tint: the green dominates red and blue; the coastal sea wash has the same green (hence the limit to the country's land + the sea margin).

## Decisions of the dev that shaped it (10/12)

- The plate is 1360, the year 1400: **Guyenne stays English but reduced to a band Bordeaux–Dax–Bayonne along the coast, plus Calais**; the rest of the 1360
  English Aquitaine (Poitou, Limousin, Périgord) is French in 1400.
- **Borders: not yet** — the join of the frontiers over the whole map is the next step, after the clean outlines.

## Open

- The join of all frontiers (France / Empire along the red line: by construction `france_propre` takes the Empire's outline out; France / Castile, Aragon, Navarre at the Pyrenees).
- England, Scotland, Norway, Sweden, Denmark, Poland, Lithuania, Hungary, the Teutonic Order: only a tint on the plate.
- `montrer_peninsule.py` (the confrontation) is written for Iberia and has **no test file**; to generalise for France.
- `planches_candidates.py` (a page of candidate plates zone by zone) was written and **never run**: the dev refused the zone-by-zone approach; to delete or rewrite.
