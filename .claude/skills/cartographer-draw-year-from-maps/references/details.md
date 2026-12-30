# Details — read the part a step names, never the whole

## The rules of the drawing

- **Never an outline of another century, no GISCO, no Cliopatria in Europe.** What no map shows is said as missing.
- **The divisions of a country** (counties, provinces) are territories under it, in **its** colour — a hundred tones is the
  rainbow he refused. Their links are proposals for the historian, never proof (CARTO-793).
- **An occupation is hatched** (the dev, 2026-12-23): the occupied state keeps its ground and its own suzerain, and the
  occupier's claim gets the same rings; neither being the other's suzerain, the Cartographer hatches both colours.
- **Licence**: PD, CC0, CC BY, CC BY-SA are traced (one BY-SA makes the whole BY-SA); the others are read and cited « consultée ».
- **Desaturated colours**: `couleurs.py` greys every new map by itself (saturation at most 0.27), dense tones kept.
- **Colours**: `workspaces/cartographer-draw/couleurs/couleurs.py <map> --ecrire`; convention in
  `files/plans/cartographer/couleurs.tsv` (1200 decides, then 1100, 1300, 1400).

## Where to find maps

- **Google Images, country by country** — one way among the others, never forgotten: « danmark historical maps 14th century », change the country, change the
  century (the dev said it again on 2026-12-26: I had not opened this file): `https://www.google.com/search?udm=2&q=<country>+historical+map+<Nth>+century`,
  then « historical map <year> »; click a map for the related ones. The page it comes from gives author, date, licence.
- **Commons** by category (« Maps showing <year> ») and the maps inside the Wikipedia pages of the period.
- **The dev's sites, never asked for again**: Emerson Kent (`https://www.emersonkent.com/maps_by_year.htm`) · David Rumsey
  (`https://www.davidrumsey.com/luna/servlet/detail/RUMSEY~8~1~37162~1210139`, in Chrome) · IEG-Maps, Mainz
  (`https://www.ieg-maps.uni-mainz.de/enter.htm`, 713 maps in 11 series, 1378 to 2008: Germany, its circles and small states, Europe from 1500,
  Italy, Austria, Switzerland, the Low Countries, Denmark; vector PDFs, CC BY-NC) ·
  Edmaps (`https://historicalmaps.edmaps.com/holy_roman_empire/`), a directory of links to maps, one page a country (menu « Historical Maps ») ·
  World History Encyclopedia (`https://www.worldhistory.org`). **City plans**: `https://paris-atlas-historique.fr/6.html` ·
  `https://sanderusmaps.com` · `https://www.byzantium1200.com` · `https://oldmap.co.uk`. A link he gives is taken at once.
- Every map used is filed by `/research-archive-map-sources`, in `cartes/cartotheque/<century>/<region>/`.

## The tools

On the disk, `workspaces/cartographer-draw/planches/`, run with `outils/py <file>`:

| script | does |
| --- | --- |
| `outil.py` | calibrate on towns or capes (`fit`), project (`forward`), cut by colour from seeds (`segment`) |
| `lignes-hongrie-1490.py`, `lignes-italie-1499.py` | cut a map by its **drawn lines** (walls) from one seed per name — the model for any map with clear borders; 10 seconds a map |
| `coupe.py` + `plates-1300.py` | cut a coloured plate |
| `assembler.py` + `pose.py` + `couches.py` | lay the cuts one over the other; `pose.py` holds the order |
| `formes.py` | the shape check: every piece that changes hands against a general map, on a picture and in a list |
| `rendu.py` | a picture of a map or a region |

Seeds are read on crops of the map with its pixel grid, 1 000 to 1 700 source pixels a crop.

## Lightening

The dev, 2026-12-26, on 1400: the sea « very simplified », then Douglas-Peucker at 500 m on the borders. 59 686 points became 27 506.

`outils/py .claude/skills/cartographer-clean-map/scripts/alleger.py packages/atlas/public/years/<year> /Volumes/Acer/atlas-historien/TMP/<task>/leger` — one
minute; it writes a copy, never the map.

1. **The sea**: long chords round the coasts, as on the map of 1200. No land changes hands, no line within 3 km of a coast, none crosses another.
2. **The borders**: once per shared border, so two neighbours keep one line. The border beside a city that would change hands is kept finer, by itself.
3. It ends on `clean`, or on `NOT CLEAN`: then nothing is installed, the fault is found first. The year's cities must be exported before, they are its proof.
4. The map before is kept on Acer, `workspaces/draw-from-plate/<year>/`.
5. **Look at the coastal names in the atlas afterwards**: the outlines go further out to sea, and « Venise » and « Genoa » of 1400 slid into the water. Say it to him.

Never on a map he drew by hand without his word: every point is fair game here. For points of ours laid on his drawing, `simplifier.py` (`/cartographer-clean-map`).

## Before installing

1. `cmp` with the last version installed: the dev may have touched the map (his Cartographer saves by itself).
2. `cartographer-clean-map/scripts/check_shapes.py` = 0; the witness towns, **with every town that revealed a fault added**.
3. `sources.txt`: each map's author, date, address, licence, use, file, number in the CMS or « À SAISIR »; then what is weak.
4. `pnpm export:content` when the CMS changed; then the texture, **last**: `pnpm --filter @europe-historical-atlas/atlas bake:year <year>` (six minutes), the button
   « Générer la texture » of the Cartographer. A save after it makes it stale: the atlas then recomputes the map at every opening.
5. Look at the map in **his** atlas (port 5173, a tab of mine), zoomed in — never in a site built apart. No spot of another colour inside a kingdom (a suzerain
   skipped), and the vassals of the third rank ticked « Montrer dans l'atlas » (Bohemia's were hidden).
6. Tell him in a few plain sentences: what changed, what is weak, and to reload the page.

## Gotchas

- An assembly takes three minutes: group the corrections, run it in the background.
- When two maps contradict each other, the order in `pose.py` decides silently: that is how Savoy fell to France.
- Commons: one download at a time, 5 s apart; a 429 means wait.
- The disk's Python wants `# -*- coding: utf-8 -*-`, and a file, never standard input.
