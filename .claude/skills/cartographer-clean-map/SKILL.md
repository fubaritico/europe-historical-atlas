---
name: cartographer-clean-map
description: Clean a year's map file in one command — one partition of every polity (no gap, no overlap, every border one line of shared points), land no polity holds given to the holders of the sheets inside it, every polity compared with before, written only when the shapes pass. Use after drawing or merging a region, before the chain makes the atlas's map, and whenever the dev shows white dots between neighbours, borders that do not share their points, a grey strip, an unclaimed zone or « une passe sur toute la carte » — « nettoie la carte », « frontières sales », « points blancs », « pas soudées », « zone non revendiquée ».
metadata:
  author: europe-map
  version: "1.0"
---

# Clean a map

> **Disposable work goes to `/Volumes/Acer/atlas-historien/TMP/`, then is deleted** (the dev, 2026-12-13): every
> temporary script, temporary data, trial run, test file — anything thrown away after use — is written under `TMP/`, in a
> folder named for the task, never in a workspace, the repository, the session's scratchpad or the Mac's disk; it is
> deleted as soon as the task is done — `/Volumes/Acer/atlas-historien/outils/vider-tmp <task>`, the one deletion a session may run (a `rm -rf` is denied; the dev, 2026-12-14). What can serve again is archived under a clear name in its home
> (`workspaces/<skill>/`, `atlas et livres/`, `cartes/cartotheque/`).

Written on the night of 2026-11-29, after the dev showed the 1200's Empire in the atlas: white dots between vassals,
borders drawn twice a few metres apart, a 24 000 km² hole between Austria and Carinthia. Measured that night on the
detail: 3 361 gaps, 133 overlaps, 9 926 border points not shared — the trace of a map drawn by several runs
(`compose.py`, `build_communes.py`, `consolidate.py`), each laying its own points. After this pass: 0 gaps, 0
overlaps, 4 stretches of sea left empty on purpose. **It works on the detail, `years/<year>-dessin`**; the atlas's
map is made from it afterwards by the chain, never cleaned by hand.

## The rules of a year's map — the dev's, always (2026-12-06 and 07)

- **A new year's map starts from zero**: a blank map and a blank registry, its polities drawn from the base's sheets —
  **never Cliopatria**: not its outlines, not its registry, not its suzerains, **not even its metadata** (names, Wikidata
  ids, polity lists; the dev, 2026-12-07: « là où il y a du Cliopatria, tout est faux »). **Every European nation: nothing
  of Cliopatria, ever.** The nations of Asia and Africa may be taken from it as they are (« je m'en branle »), at the very
  end, to fill the land no research covers. The Rus' and the Horde: to settle with him.
- **The CMS is the one truth of the facts** — holders, names, the hierarchy — written into the map whole, at every pass
  (`sync_with_cms.py --write`); no filter of mine between the base and the map.
- **The Cartographer's map is the one truth of the lines** (`years/<year>`, his retouches in it): once it exists, nothing
  writes its outlines again (`atlas_from_detail.sh` refuses); the base reaches it through the registry only.
- **Every polity of the map has a rank** — all of them, no exception: from its territory's kind in the base; with no
  territory, deduced from its name or its nature (« royaume » a kingdom, « Horde » a khanate…), even with no source. A map
  with a polity without a rank is not finished (`ranks.py <year>` lists and fills them).
- **Every vassal sits under its suzerain**: a crown of several realms (the crown of Aragon: Aragon, Valencia, Majorca,
  Barcelona) is one hierarchy, its realms and their vassals under its head, never sovereigns side by side.
- **The colours are carried from one century to the next** for every country that exists in both (`colours.py <year>
  <year before> --write`, then `bake:year`); the colours he set himself are kept (`--keep`). 1100 and 1200 are the right
  ones; he changes the rest after.

## The command

```bash
zsh .claude/skills/cartographer-clean-map/scripts/clean_map.sh <year>            # on a copy, on Acer: measures, cleans, checks
zsh .claude/skills/cartographer-clean-map/scripts/clean_map.sh <year> --write    # the same, then replaces the detail
zsh /Volumes/Acer/atlas-historien/workspaces/draw-from-plate/1200/hre/_outils/atlas_from_detail.sh <year>   # then the atlas's map
/Volumes/Acer/atlas-historien/outils/py .claude/skills/cartographer-clean-map/scripts/sync_with_cms.py <year> [--write]   # --write refused while a move rests on a link not re-read
```

~4 minutes for the whole map of 1200 (330 polities, 270 000 points). It refuses to write when a shape fails, when a
polity outside the set changed, or when the registry changed during the run. The detail before is kept in the run's
folder (`/Volumes/Acer/atlas-historien/workspaces/draw-from-plate/<year>/nettoyage-<date>/avant/`). **Tell the coder before the chain**
(it rewrites `years/<year>`), and tell the dev to reload his Cartographer **without saving** — his open page holds the
old outlines and would write them back.

## What each step decides — the rules, and why

| step | the rule | why |
| --- | --- | --- |
| land held by no polity (`terres_libres.py`) | a piece with sheets of the year inside goes to their holder (one holder: the whole piece; several: each part to its nearest sheet), with 10 km of its sea; **only pieces under 50 000 km², only the land within 150 km of a sheet** | Scania was open to the sea, so no face of the partition held it. Without the limits, one run gave Siberia to Rostov-Suzdal and the north Caucasus to Georgia on one sheet: the zones of blur stay empty and are listed |
| a gap between polities (`partition.py`) | to the holder its sheets name; a polity of the registry with **no outline anywhere** named by a sheet inside takes it (Masovia); a tie goes to the longest edge; **a gap over 1 000 km² is shared** between its neighbours, each part to the nearest of their edges or sheets; a gap with no sheet under 1 000 km² goes to the neighbour with the longest edge; **a gap over 25 km² that is mostly sea stays empty** | given whole by two sheets, eastern Bosnia went to Doclea; shared, it went to six neighbours. The sea guard: the bands of sea close the Mediterranean and the Baltic |
| an overlap | to the holder its sheets name, else **shared** when over 100 km², else the longest edge | given whole by edge length, Spoleto lost 695 km² to Tuscany on no reading |
| the border's points | all outlines noded together, each polity written back from its faces: two neighbours have the very same points | the white dots of the atlas are the slivers between two lines a few metres apart |

**Every gap or overlap given without a sheet is a deduction, not a reading** (memory `no-source-deduce-the-holder`):
the run lists those over 25 km² — say them to the dev with the deductions likely wrong (Lebus to Brandenburg, 1200),
and put them in the research list of `next-historian.md`.

## Before cleaning: declare the polities the base has and the map lacks

A region the base fills with sheets but the registry has no polity for (Masovia, 20 sheets, 2026-11-29) is a gap the
partition would give to a neighbour. Declare it first, from the base:
`$P /Volumes/Acer/atlas-historien/workspaces/draw-from-plate/1200/hre/_outils/declare_untied.py <map> <w,s,e,n> --write`. A polity of the
registry not linked to its CMS territory (`territory` missing, Bosnia) does not receive its sheets' votes: link it.

## Before cleaning: a coast laid by script bites the sea

**The coasts are never followed** (the dev, 2026-11-28, and again 2026-12-02, after a day of polities laid by script —
Natural Earth's provinces, Cliopatria's outlines — that stopped at the shore: _« on mord sur la mer … je ne comprends pas
comment ça a été oublié »_). The rule lived only in the hand-drawing skills, so every script that lays a polity skipped
it. **Any polity laid by a script from a reference, from provinces or from a box takes its sea before the partition**:
`$P .claude/skills/cartographer-clean-map/scripts/sea_bite.py <map> <w,s,e,n> <polity id,…> [--sea-km 40]` — each stretch of sea up
to 40 km to the nearest coast (Voronoi), the sea measured against Natural Earth's land, so a desert left empty is never
taken for sea. Then `clean_map.sh`.

## After cleaning: the debris the checks do not see

**`clean_map.sh` sees gaps, overlaps and unshared points — not debris** (the dev, 2026-12-03: _« des trucs qui traînent,
des tracés parasites … ta fonction de nettoyage, elle repérait pas ces trucs-là ? »_). After any move made by script —
provinces, a reference, a box, cities — count them, on the detail and on the atlas's map:
`$P .claude/skills/cartographer-clean-map/scripts/debris.py <map>` lists slivers (thin detached parts), coastal shards, enclaves and
islands. **Slivers and shards are never left**: `--fix <out> [--fix-km2 50]` gives each to the polity around it (or the
sea), on a copy, then `clean_map.sh`. Enclaves are fixed only inside a box where none is wanted
(`--fix-enclaves-in w,s,e,n`), never the lords' enclaves of the Empire, and `--keep` the real ones (castles of the
Nizaris, of the military orders). Measured 2026-12-03: 42 slivers and 62 shards on the atlas's map before, 6 and 9 after.
Two more tools of that night: `smooth_box.py <map> <box> [--km 2]` (spikes and notches under 4 km, comb teeth of a carve
against provinces) and `city_cells.py <map> <box> <cities.json> [--cap-km 45] [--year 1200]` (a misplaced city's ground to its holder,
the cell of the sheets' Voronoi, capped and smoothed; a cell that would make an enclave is listed, left) — each followed
by `debris.py`, since a cut leaves its own slivers. **A city whose holder's ground does not touch its cell**
(2026-12-03, Kars behind Georgia, Alanya behind Byzantium): `corridor.py <map> <cities.json> <names> [--units
<geoBoundaries ADM2,…>] [--enclave] [--write]` gives the land between them to the holder, minus every other holder's
sheet cell, snapped to today's districts (`outils/geodata/geoboundaries/`) so no straight band is left; `--enclave`
makes the city's own district an enclave when the way is barred. A sheet with no holder on the map blocks nothing:
check the neighbours' cities after it (`cities:alerts` — Ani went to Kars's lord and came back by `city_cells.py`).
**Ground from a reading** (2026-12-03, the Middle East of 1200): `give_ground.py <map> <polity> --units
<geojson>:<name>|… [--replace]` gives today's districts read for a polity (the Shirvan between the Gök Çay and the
Caspian; Antioch kept to its districts, the rest left to `partition.py` and the sheets), and `--free <lon,lat>;… --km R`
gives the land nobody holds within R km of the cities read (Cyrenaica to the Banu Sulaym, 80 km: the coast and the
Jebel, not the desert). A new polity is declared in **both** registries first. Then `sea_bite.py`, `partition.py`.
**`debris.py --fix-in w,s,e,n`** bounds the fixes to a box: without it, a fix over Veneto touched Norway.

## The other scripts, by need

- `mesure.py <map> <box>` — the defects alone (gaps, overlaps, border points not shared).
- `compare.py <before> <after> <box>` — who lost or gained ground; any polity outside the set that changed.
- `ici.py <map> lon,lat …` — who holds a point, and the sheets around it (to answer a screenshot of the dev's).
- `voir.py <map> <out.png> <box> [scale]` — the outlines of a box as an image, to look at before writing.
- **The guard of `--write`** (2026-12-04, evening): written on 1200 and 1300 that afternoon from links nobody had
  re-read, it put Normandy and Aquitaine under France (the homage of Le Goulet, de jure), Greater Poland under the
  Empire (a link of 1100 read « from then on ») — the dev: « des vassalités qui n'existent pas … j'ai pas confiance ».
  Since then: only the links whose `nature` is `effective` (CMS-620) are followed; dates are read as the core reads them
  (`dateCoversYear`: a date alone covers its year — the dev, 2026-10-30); and **a move is written only when every link
  of its country at the year is in the register of links read** (`/Volumes/Acer/atlas-historien/workspaces/enter-in-cms/liens-relus.tsv`,
  written by `research-enter-in-cms/scripts/chain_fix.py`, « garder »). The plan lists the unread ones (UNREAD LINKS BEHIND A
  MOVE); one is enough to refuse the write. 1200 repaired that evening: 60 links read, 23 to the bin, 14 to homage.
- **`sync_with_cms.py <year> [--write]`** — **the map synchronized with the CMS, the one source of truth** (the dev,
  2026-12-04: « une seule source de vérité … dès le départ … plus jamais ce genre de questions »; replaces
  `align_suzerains.py`). Ties every country to its CMS territory (Wikidata, else name), sets every tied country's
  suzerain from the base's links at the year — the nearest lord, climbing over a level the map does not draw — and
  removes it where the base says sovereign. What the base does not settle (two suzerains, a suzerain not drawn, nothing
  at the year, a cycle) is listed and left: **corrected in the base, never in the registry**. Run by the chain
  (`atlas_from_detail.sh`) before every write of a map; run it alone after any entry that touches a chain.
- `resea.py <map> [--sea-km 40] [--write]` — the sea of the British Isles redone as smooth bands (the comb teeth of
  2026-11-29); its frame is the British Isles' — copy and change it for another coast.
- `check_shapes.py <map>` — each polity's shape built the way the atlas builds it.

All run with `$P=/Volumes/Acer/atlas-historien/outils/py` (shapely 2.0, pillow, on the archive disk); the geodata
(Natural Earth admin 1) comes from `compose.GEO`.

## Filling the voids of a map he drew — ADD ONLY (2026-12-09)

The dev, 3 h: _« il faut ajouter, il faut pas commencer à modifier des choses … je t'ai demandé d'ajouter, de combler
les trous »_. A first fill of 1100–1400 ran the partition over his map: −1 233 of his points and −3 047 km² in 1100
(Poland, Khwarezm). And, earlier that night: _« pour la propreté des cartes, c'est vraiment à la fabrication qu'il faut
que ce soit fait de manière méticuleuse »_. So the fill is built on a COPY, cleaned there, and only its new ground is
added to his file:

| step | script | what it does |
| --- | --- | --- |
| measure | `vides.py <map> [--min km2]` | free land inside the relief's bounds (45° W – 78.75° E), each piece with its regions of today and the polities on its edge |
| fill | `fill_void.py <map> <plan.json> [--write]` | a plan of polities and regions/places → FREE land only, new polities declared (`wikidata` kept, null when unknown — the registry's schema requires the key) |
| redraw | `redraw.py <map> <before> <rivers.json> <plan.json> [--write]` | the night's ground redrawn on river basins (HydroRIVERS), places, sea bands — never today's regions; only ground `<before>` did not hold moves |
| clean the copy | `simplifier.py <map> <before> [--close-m 150] [--write]` | the night's points: aligned within 300 m, or closer than 150 m to a neighbour; **his points kept by their coordinates**, not by his area (his sea bands cover the night's coasts) |
| add | `ajouter.py <before> <copy> <out>` | his file kept whole (anchors at their index, rings, `borders.json`); only land no polity of `<before>` holds goes in, as new rings reusing his points; a ring that would break a valid shape is not added |
| prove | `ce_qui_a_bouge.py <before> <after>` | his points gone and km² lost per polity — **must be 0 and 0** |
| measure the lines | `qualite.py <map>` | points closer than 150 m, clusters, spikes, useless points; compare with `<before>` |
| write | `format_cartographe.py <file.json>…` | the Cartographer's layout, numbers as JavaScript writes them: the diff shows only additions |

`remap_borders.py <before> <after> [--write]` carries `borders.json` over a renumbered map (by coordinates) — **compulsory
after any script that rewrites `polities.json`** (2026-12-09: three correction scripts renumbered 1200, 1300, 1400 and broke
105 of his 112 border overrides, silently; he redid them by hand). An add never renumbers. The sea band (`sea_bite.py`) goes to the NEW polities only:
given to his, it rewrites his coasts (Norway of 1300 gained 191 000 km² of sea).

## Gotchas

- **The disk can drop mid-run** (2026-11-29): the script stops on « DISQUE ABSENT »; the detail is only replaced at
  the end, from a finished copy — nothing half-written.
- **Never in the same run as a drawing**: one writer per map. The Cartographer's page open on the year writes back
  its own copy at its next save.
- **A map with no detail (`years/1100`) is cleaned by `partition.py` alone, on a box around what was cut** (2026-11-30,
  the shires of 1100: 366 gaps and 76 overlaps after a cut by script, the dev: _"anticipate it, it is not mine to
  do"_). `clean_map.sh` takes the whole map and would touch regions nobody changed. Keep the box off the neighbours'
  own gaps: a first box reaching the Irish Sea filled 2 600 km² inside Ireland (`compare.py` said `OUTSIDE THE SET`).
  Measure with `mesure.py` after every cut, before saying it is done.
- **A polity removed leaves its land empty** (2026-12-03: the March of Verona, removed with the vanished frames the
  night before, left 15 000 km² of Veneto to nobody — open to the sea, so no check saw a gap). After removing a polity,
  give its ground to the holders of the sheets inside it, by today's communes or districts, then `partition.py`.
- **A box run of `partition.py` must leave the polities outside the box whole** (fixed 2026-12-03): a sheet of a far
  holder inside a big gap rebuilt Eichstätt from that one piece; the hole a vassal outside the box makes in its
  suzerain (Milan in the kingdom of Italy) was taken for a gap. Always read `compare.py`'s `OUTSIDE THE SET` lines.
- **A polity cut into new ones breaks the chains of the cities inside it** (2026-11-30: England cut into shires,
  8 343 sheets of 1100 held « by the king, on the kingdom » turned yellow in the Cartographer — the shire under them
  was not in their chain). After any cut: `pnpm cities:alerts --map <year>`, re-point the sheets to the new level's
  titles by script (`/Volumes/Acer/atlas-historien/workspaces/find-sources/1200/shires-angleterre/travail/fiches_shires.py`), then the export —
  before showing the dev.
- **A script never writes a source by its number** (2026-12-03, the Levant of 1100: the points of `city_cells`, `smooth_box`,
  `debris`, `sea_bite` were sourced 7 — Natural Earth admin-1 in 1200, undeclared in 1100 — and `cities:alerts` refused the
  map). They declare « computed by script from the year's city sheets » by name (`computed_source`). A map written by
  script goes through `prettier --ignore-path /dev/null --write` before its commit, or the whole file shows in the diff.
- **The shape of a border is not cleaned**: a straight line from Cliopatria (Sweden–Denmark, France–Empire) stays
  straight — that is a redrawing (`/cartographer-draw-from-plate`, `build_communes.py`), not this pass.
