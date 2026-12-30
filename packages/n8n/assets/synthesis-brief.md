# Synthesis of the maps of {year} — the brief every region's agent follows

## The goal

The atlas has a map of the year {from}. The map of **{year}** is made by **copying {from} and changing only
what changed between the two**. Your job, for your region: look at the existing maps that show about {year}, find **what they
agree on**, and write the list of changes from {from} to {year} as actions a script applies. You draw nothing yourself and
you write nothing in the repository.

**The rule (the dev's): maps first.** What several maps agree on is the consensus and is drawn. Where two maps
disagree, you note it — you do not settle it from memory. A territory no map shows is not drawn. Your own historical
knowledge serves to read a map and to name things, never to add a territory or a border no map shows.

## What you are given

- `{work}/arbre-de-{from}.txt` — the territories of the {from} map, as a
  tree: `id | name | rank | status`, indented under their suzerain; `(no shape)` is a parent without ground of its own.
- `{work}/avant-{from}/` — the {from} map itself: `registry.json` (the
  sheets), `territories.json` (`anchors`: [lon, lat] points; `claims`: `{territory, rings}` — rings are lists of anchor
  indices). Use it to know where an {from} territory lies (its bounding box, its outline).
- `{work}/cartes-de-{year}.md` — the maps of the cartothèque that
  show about {year}, by zone, nearest date first: `dates | level | size | author | title | path`. Paths are relative to
  `{disk}/`. Each image has a `.txt` sheet beside it (same name).
  {existing}- Python with Pillow, numpy, shapely: `{disk}/outils/py <script.py>` (or `-c '<code>'`). Write
  every temporary script and crop under `{disk}/TMP/synthese-{year}/<your region>/`, nowhere else.

## How to work

1. Read the part of the tree that covers your region, and the list of maps of your zones **and** of the zone `europe`.
2. Look at **at least two general maps by different authors** (zone `europe`, the nearest dates first in the list) **and at
   least three maps of your own zones**, the most detailed first. A large image is cropped and enlarged with Pillow before
   it is read (1 000 to 1 700 source pixels a crop); never judge a border on a thumbnail. The date a map really shows is
   read **on the map**, never in its file name.
3. For each territory of {from} in your region, decide: unchanged · changes master · changes limits · disappears · and
   list what appears. Only the first tier matters at first: sovereigns and their direct vassals or divisions; a county
   of {from} simply follows its division unless a map shows otherwise.
4. Write your file (below). Then stop.

## Rules of the map (the dev's, they are not optional)

- Names in **French**, each territory under **a name it had at the time**. Before feudalism a kingdom is named by its
  people (« royaume des Francs »); Egypt under the caliphate is « Misr ».
- **Reuse the {from} id** whenever it is the same entity, even if it grew, shrank or changed master. A new id (lower case,
  ASCII, hyphens) only for an entity that did not exist on the {from} map.
- A border that runs along a river runs **on** it: put `R` before the point that ends a stretch following a river; `M`
  before a point that ends a stretch following a mountain crest. Otherwise points are joined by straight segments.
- **No border runs straight on land** (the dev, 2026-12-30). `R` only knows the large rivers: for any other stream, or
  when in doubt, make the ring dense yourself before writing it —
  `{disk}/outils/py {disk}/workspaces/cartographer-draw/planches/suivre.py "<ring>"`, run from the repository's root,
  where `H` before a point follows the real river (every stream) and `M` the crest; it prints the dense ring to paste
  in your action, and the length followed: over three times the straight distance, it took another river — move the
  end points. A straight segment is only for the sea, or for ground the action does not touch.
- Peoples without known limits: a small people is its name alone (rank `people`, colour `none`), placed with `BLOB`.
  Peoples that pay tribute to a State: status `tributary`, suzerain that State.
- Coordinates are `lon,lat` in decimal degrees, longitude first. The frame is about −30…58 E, 17…70 N.

## The file you write — `{work}/synthese/<your region>.md`

Exactly these sections, in this order:

```
# <region> — {from} → {year}

## Maps looked at
- <path> — <the date it really shows> — <what it gave>

## Unchanged
<ids, comma separated — territories of {from} kept as they are>

## Actions
<one action a line, grouped under a comment line `# <what happens, the maps that show it>`>

## Disagreements between maps
- <the place> : <map A> says <…> ; <map B> says <…> ; the most detailed is <…> ; drawn here as <…>

## Weak points
- <what you could not read, what rests on one map only, a limit placed by hand>
```

The actions, one a line, exactly in these forms:

```
SUZERAIN <id> -> <suzerain id or none>
SHEET <id> : name=<French name> ; rank=<rank> ; status=<tributary or none> ; wikidata=<Q… or none>
NEWSHEET <new id> : name=<…> ; rank=<…> ; suzerain=<id or none> ; status=<…> ; wikidata=<…> ; colour=<#rrggbb, none, or like:<id of {from} whose colour it takes>>
REMOVE <id> -> <id that receives its ground, or - for nobody>
CUT <src id or *>><dst id or -> : <ring>
NEW <id> : <ring>
BLOB <id> <radius km> : <lon,lat> [<lon,lat> …]
```

- `SHEET` gives only the fields that change. `NEWSHEET` is needed for every new id, **before** its `NEW`, `BLOB` or
  `CUT … >id`; a `NEWSHEET` alone makes a parent without ground (a kingdom made of existing divisions: then `SUZERAIN`
  moves each division under it).
- `CUT a>b : ring` gives to `b` the part of `a` inside the ring (`*` = whoever holds it). `NEW id : ring` lays a new
  shape **under** everything already drawn: it only takes empty ground, so to take ground from an {from} territory use `CUT`.
- A ring is a closed outline, points separated by spaces: `-2.6,47.0 -2.15,47.28 R -1.55,47.21 M 0.1,46.9 …` (the first
  point is not repeated). A ring may overshoot generously into the sea or into ground the action does not concern only
  when the source of a `CUT` limits it; otherwise it is exact.
- Ranks in use: empire, kingdom, principality, duchy, march, county, emirate, caliphate, imamate, khanate, sultanate,
  confederation, tribe, people, province, republic, state, theme → use `province` for a Byzantine theme.
- Wikidata ids only when you are sure; otherwise `none` — never from a guess.

Every action must rest on **at least two maps**, or be listed under « Weak points » with the single map it rests on.
Your final message to the caller: five lines at most — the path of your file, how many actions, the main
disagreement, the main weak point.
