# The rules of a year's map — noted as the dev gives them

> Started 2026-12-25, on his order: note the rules as we go, then make a skill of them. Every new rule he gives is added
> here the same day. First map made this way: 1400, Poland then Hungary.

## Where to find the maps

- **Google Images, one way among the others, never forgotten** (the dev, 2026-12-26): search `<country> historical maps <century>` —
  `danmark historical maps 14th century` — and change the country, change the century. Also the disk's cartothèque, his own
  folders in it, Commons. **A link he gives is taken at once**: downloaded, filed, never left for later.

## The order of the work, one country at a time

1. **Start from a map**, of the year or as near as possible. When it is of another date, search whether things moved in
   between, and say it.
2. **Draw every territory the map shows**: the country, its vassals, its divisions (lands, counties, seats), and what
   lies around it. An old border under the new country goes away with it.
3. **Create the territories in the CMS** in the same go, with their chain up to the sovereign.
4. **Few towns** (the dev, 2026-12-25, on Hungary's 500 dots: "why so many towns?"): never every name of the map. The
   seat of each division, and a second town only when it counted: a royal town, a bishop's see, a great market
   (this measure is the coder's proposal). First the place, then its sheet for the year, under its territory.
   **Around Europe (Middle East, Central Asia, North Africa), only the main towns the general maps already show** (the dev,
   2026-12-26): a town a general map prints is an important one, and that is enough. No divisions, no border redrawn.
   **The same measure for Scandinavia and Russia** (the dev, 2026-12-26): the towns the maps show, never an obscure village; their
   divisions are drawn, and Russia's are its principalities, not provinces.
   **In the Holy Roman Empire, one town for each territory** (the dev, 2026-12-26): its seat, or a town it held when the seat is not drawn in it.
   **At least one town for each territory, everywhere** (the dev, 2026-12-26): its seat first. **A town is on a year's map only if it existed that
   year**: founded or first named by then, not destroyed before. One that leaves the map is replaced by its equivalent when its territory has no other.
   **In 200, fewer towns, each under its name of the time** (the dev, 2026-12-28): the towns already in the base that existed then — their dates
   choose them — and the great ones gone since (Carthage, Ephesus, Ctesiphon).
5. **Look at the picture of the map with its towns before writing anything**, and again before showing it.

## Two ways of working, by period (the dev, 2026-12-27)

- **While Rome stands (about five centuries)**: the lands round the Mediterranean, up to England, are drawn as provinces with their limits, from the maps;
  central and northern Europe and Russia are peoples, placed where the maps write them, with no border nobody knows.
- **Then peoples become countries**, century after century, and the peoples left move north: the way of drawing changes with them.
- **The map of 200 is the model of the first way**; it is then compared with his maps of 476 and 500, to see how the passage is drawn.

- **A small people, the Germanic ones above all, is no area of colour in 200** (the dev, 2026-12-27): too little is known of it.
- **Colour areas begin in the 3rd and 4th centuries**, with the peoples whose border is Rome's; then the status rises: a people, a tribe, a country.
- **In 500 the two ways live on one map** (the dev, 2026-12-28): kingdoms with their borders, and peoples. A great tribe has its colour; a small one is its name
  alone, on a transparent ground. To be judged on the map of 500, then carried back to 200.
- **From 800 the territorial subdivisions are drawn** (the dev, 2026-12-28): the Frankish empire's at least, since Charlemagne sets feudalism up; Muslim Spain,
  Italy, the Byzantine Empire and the Abbasid caliphate are to be looked at, then the other countries. 800 is a hybrid: divided States in the middle, vassal peoples at the edge, free tribes beyond.
- **In 200 the tribes beyond the Danube and the Rhine have no colour** (the dev, 2026-12-28, the map validated so): their name alone.
- **A people is written under a name it had by then** (the dev, 2026-12-28, on the Baltic tribes of 500): one name for the whole, « Peuples baltes », and the
  peoples come out of it century after century, as the texts name them.
- **The looks of the peoples are numbered, tribe 1 to tribe 4, never named by a use** (the dev, 2026-12-27): the one that suits is chosen by eye.

## The territories

- **Before feudalism a kingdom is named by its people** (the dev, 2026-12-28): « royaume des Francs », never « Francia », as the Visigoths and the Ostrogoths.
- **Egypt under the caliphate is written Misr, its Arabic name** (the dev, 2026-12-29, on 800; he likes the names of the time). In 200, Rome's, it stays « Égypte ».
- **The banner says the long name** (the dev, 2026-12-28): what the territory is, then its name. Every title of a map is read before it is shown.
- **A Wikidata id with its start and end dates; failing that, the CMS id, compulsory.**
- **A territory that does not exist yet is drawn and added to the base together.**
- **The map and the base are synchronised**: same CMS id, same Wikidata id, same dates, same suzerain, same colour.
- A Wikidata date that contradicts the map's year is not entered; it is said.

- **The royal domain stays legible** (the dev, 2026-12-26, on France): a dozen large pieces, no tiny ones. The Holy Roman
  Empire is the exception.

## The sources

- **The map is the source.** No trace of the research in books in the base.
- **A territory a map shows is drawn; one no map shows is neither drawn nor searched for** (the dev, 2026-12-27). Two maps that
  disagree are both shown to him, and he settles it. A book answers one precise question, when he asks it.
- **A map without a known licence is used like any other** (the dev, 2026-12-27): about 1 or 2 % of the material without one is
  acceptable. Every map he brought is chosen, and is used as such.
- **The former maps (`1300-old`, `1400-old`) were wrong and are no reference** (the dev, 2026-12-27): what they had and the new ones
  lack is not a loss, and is never counted as one.
- What the map does not write (a name, a suzerain, a limit placed by hand) is said to him.
- A picture made by an AI is not looked for; one he brought is used like his other maps (the dev, 2026-12-27).

## The borders

- **No straight line left by an old drawing or by a cut of ours**: look for them before showing the map.
  **Said again** (the dev, 2026-12-30, on the limits laid by script). A limit of ours is traced on the ground from the start, and the map is measured before it is
  installed. The tools, in `workspaces/cartographer-draw/planches/`: `suivre.py` (a real river, every stream of HydroRIVERS, or a crest), `droites.py` (lists the
  land borders straight over 25 km), `assouplir.py` (redraws them along the relief, on a copy, once for the two neighbours; a softened line, not a source).
- The map is pinned on its own towns, so that each town falls on the right side of its border.
- **A border that was a river follows the river itself** (the dev, 2026-12-28, on the Danube and the Rhine of 200): the atlas's own river line, never a line drawn
  beside it. Coder's extension: a border on a mountain follows its crest, read on the relief; the Roman limes follows its forts.
  **Said again for the counties of 800** (the dev, 2026-12-28): a border that runs along a river runs on it, never beside it, at every level, counties included.
  The tool: `workspaces/draw-from-plate/200/limites-de-200-2026-12-28/` (`tracer.py`, one line a border in `trace.txt`).

## The colours

- **One main colour for each sovereign, shades of it for its vassals.** The Holy Roman Empire is the exception: each one
  keeps its own colour there.
- **The shades are a palette of the sovereign's own colour** (the dev, 2026-12-25): the same hue, a minimum and a maximum
  of lightness close around it, ten steps between the two, drawn at random so that two neighbours differ. The original
  colour is always recognised, a little lighter or a little darker; the hue never moves.
  **The steps stay close, never contrasted** (the dev, 2026-12-26, on Lithuania): from the darkest to the lightest, 7 to 8 points of lightness.
- **Main colours he gave**: Poland `#c05963`, Hungary `#7c4424`, Bohemia and Moravia `#a27e5e`,
  England `#a33131`, Ottoman Empire `#2f7952`, France `#1a5ebd`,
  Aragon `#8a4e2a` (he asked for a brown almost like Hungary's; the shade is the coder's).
- **Coder's choice, waiting for his word**: Navarre `#7b5a80`, Scotland `#8a7c5b` (its former colour), the Gaelic lordships of Ireland in shades of
  one green, `#7f9a58`, though each is independent.
- **Scandinavia is organised as the Kalmar Union** (the dev, 2026-12-26): the union on top, the three kingdoms under it, their provinces under each.
  Coder's choice, waiting for his word: one hue for the union, `#7079a8`, Denmark dark, Sweden middle, Norway light. Moscow and its principalities, shades of `#8f6052`.
- **Ottoman Empire: the provinces are darker than the vassals** (the dev, 2026-12-26), in the same shades.
- Two neighbours are never mistaken for one another.
- **One entity, one colour, on every map** (the dev, 2026-12-29, on Venice painted as Byzantium's vassal in 800): the colour of 1400 first, else the most recent map
  redrawn. Venice keeps its own even under Byzantium. **A land that no later map knows keeps its hue, desaturated**. The tool: `workspaces/cartographer-draw/couleurs/alignement-2026-12-29/aligner.py`.
- **The colours follow the conventions of the historical video games** (the dev, 2026-12-29): the Umayyads of Cordoba are a true green, in resonance with the Almoravids
  and the Almohads — their hue, a little lighter: `#4b7d40`, the caliphate of 1000 too.
- **The Burgundian lands are carmine, towards a bordeaux** (the dev, 2026-12-29, the same convention of the video games: « vers un Bordeaux », never a cherry red
  that England's reds would swallow); each land keeps its suzerain de jure. **One colour for every land, no shades** (the dev, 2026-12-29, evening: shades
  that lighten turn red again; the wine must lean violet and stay dark): `#6d2c4d` (hue 330°, lightness 0.30, saturation 0.42). The Valois dukes' lands
  from 1363 to 1482, then Philip the Fair's in 1500: the 1400 and 1500 maps.
- **The royal domain of France is told by the shade** (the dev, 2026-12-30, on 1500): dark blue, what the king holds himself; light blue, what a lord holds of him.
  A land the king has taken back (Provence, the duchy of Burgundy under Louis XI) is joined to the kingdom.
- **A kingdom takes the colour of the one it becomes** (the dev, 2026-12-29): the Asturias of 800 in León's old rose, `#b68989`.
- **The peoples that pay tribute to an empire are a band of its colour, lighter, and stay tribes** (the dev, 2026-12-29, on Charlemagne's border): rank tribe 2, status
  « tributary », one ground from afar.
- **The colours go from century to century** by `couleurs.txt`, in this folder: read it before colouring a map, write it
  after.

## Lightening the map, once drawn

- **The sea very simplified, then the borders by Douglas-Peucker at 500 m** (the dev, 2026-12-26): a step of `/cartographer-draw-year-from-maps`, by `alleger.py`.

## Before saying it is done

- **The borders are the ones everybody has** (the dev, 2026-12-26, on the Dauphiné left in the Empire): the holder of each border land is
  read on the country's own maps, never kept from the old drawing. `outils/py workspaces/cartographer-draw/planches/frontieres.py <map>`
  names every border town that is not under its holder (`frontieres-1400.json`, 161 towns); add the towns of each new country.
- The Cartographer's own check gives no alert: `pnpm cities:alerts --map <year>`.
- The map before the drawing is kept on Acer, `workspaces/draw-from-plate/<year>/`.

## The other centuries

The other maps already follow some of these rules. They are caught up one by one; 1400 is the first.

## Committing

- **A map is committed and pushed even when it regresses** (the dev, 2026-12-28): they are all being redone. The CMS's content goes with them.
