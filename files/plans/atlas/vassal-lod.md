# Vassals by zoom — ATLAS-253 (2026-10-18)

> The dev's idea and decisions, 2026-10-18: like Europa Universalis, the atlas shows homage as a level of
> detail. From afar a vassal wears its suzerain's colour and no border separates them; closer, its own colour
> and the border fade in, as the rivers do by rank. A sub-vassal goes through its direct suzerain's colour
> first. **Requirement: no frame-rate cost, no heavier code.** The Cartographer does not change.

## Measured before designing

- **1100 has two levels today**: 84 territories with no suzerain, 56 direct vassals, no sub-vassal. The
  mechanism is general (depth N), the cost today is one extra tint per vertex.
- **Every territory has a colour** — pinned, or an automatic palette slot (`core/editor/territoryColours`). So
  close up the atlas shows the Cartographer's colour, and "a vassal with no colour of its own" does not
  exist: that criterion, written by Claude, was dropped from the ticket.
- **The fills already carry a tint per vertex** (`atlas/scene/fillLayer`, `Uint8×3`), blended in a
  `ShaderMaterial`; the rivers reveal by rank with a per-layer opacity (`scene/riverLayer`,
  `rankOpacity`). The borders are one composed layer grouped by pattern (`scene/composedLineLayer`), whose
  opacity setter reaches the inlay only.

## The design

- **Level of a territory** — its depth in the homage chain (0 = no suzerain). **Display level L** — what the
  zoom shows: a territory of depth `d` wears the colour of its ancestor at depth `min(L, d)`.
- **Split level of a border** — the first L at which its two sides wear different colours: 0 between two
  independent realms, `k+1` between two territories sharing an ancestor at depth `k`. A border is hidden below
  its split level and fades in at it.
- ~~**Zoom → L**, continuous, from dev-panel thresholds like the rivers' (`revealStart`, `revealEnd`, `fade`):
  level 1 reveals at `revealStart`, the deepest at `revealEnd`.~~ — *struck 2026-11-01: since 31/10 the levels of detail
  choose L — none afar, the direct vassals from 0.45, their own from 0.65, every deeper one from 0.8 (ATLAS-838, 2026-12-30; every level from 0.65 before) — in a fade in time, never with the zoom
  (`detail-levels.md`, `scenarii/s04-levels-of-detail.md`).*

## Steps

1. **core** — `editor/homageLevels`: each territory's chain of ancestors, the colour id at a level, a border's
   split level, the deepest level. Pure, tested with literals. A homage loop (refused at input, possible in a
   hand-edited file) breaks the chain where it repeats: the territory is read as its own root, said once.
2. **atlas fills** — one tint attribute per level, a `detail` uniform set from the zoom; the shader mixes the
   two levels around it. No triangle is recut, no buffer rewritten while zooming.
3. **atlas borders** — `exactBordersOf` gives each group its split level; one composed layer per level, its
   whole opacity set from the zoom (level 0 always shown).
4. **dev panel** — a `vassals` group: ~~`revealStart`, `revealEnd`, `fade`, and~~ an off switch that shows every
   territory in its own colour (today's look, for comparison). *The three sliders struck 2026-11-01: removed on 31/10 with
   the levels of detail (the dev: « il y a trop de réglages »); the switch stayed.*
5. **Parity table** in `.claude/rules/architecture.md`: a difference by design (the atlas only).

**Aside, asked the same day**: rivers always shown, as in the Cartographer — no code, set the dev panel's
"minors visible from" to 0 and judge; if kept, the default moves.

## A territory shown or not in the atlas — CARTO-588 (2026-11-28)

> The dev's rule, 2026-11-28, said and confirmed in his words. **The purpose**: the historian enters and draws the whole
> chain of homage now — duchies, then counties, bishoprics, abbeys inside them — and the general map shows only what
> it should; later, the focus mode on a kingdom or on the empire can show more of that realm, with nothing to enter
> again. Hiding is a choice of display, never a loss of data.

**A box per territory, « Montrer dans l'atlas »**, from the second rank of homage down. A territory unticked is **folded**
into its first suzerain shown: its ground takes that suzerain's colour, no hole, no border between them, its own
vassals one rank up. The levels of detail are counted on what is shown.

**Its default**, by the territory's place under a **king** — not by its size (the dev: « oublie la notion de la taille,
c'est la profondeur de vassalité qui est importante » — the depth in the hierarchical chain, its name since 28/11):

|                          | N-1                                                  | N-2                                                         | N-3 and deeper   |
| ------------------------ | ---------------------------------------------------- | ----------------------------------------------------------- | ---------------- |
| **a kingdom**            | always shown, no box — the zoom already reveals them | box, **unticked**                                           | box, unticked    |
| **the empire**           | always shown, no box                                 | box **ticked when its suzerain is a kingdom**, unticked else | box, unticked    |

**Why**: by default the atlas shows the direct vassals of a sovereign or of a king. In the empire there is one floor
more — the emperor above kings such as Bohemia's — so a direct vassal of the king of Bohemia sits at N-2 and holds the
place Normandy holds under the king of France; a vassal of a duke of the empire is a small fief, as a kingdom's N-2.

**In the atlas** the year is kept whole and only the general map's copy is folded, so the focus mode will have the
whole year at hand.

### Built — 2026-11-28

| what | where |
| --- | --- |
| the field, optional as `shortName` — absent, the rule decides | `showInAtlas?: boolean` in a territory of `registry.json` (`core/data/yearFormat`) |
| the rule: depth, box, default, receiver | `core/data/atlasDisplay` |
| the fold: a copy of the year, the files untouched | `core/data/atlasFold.foldForAtlas`, called in one place, `core/data/yearManifest.authoredYearRegions` |
| the box in the Cartographer | `TerritoryForm`'s `ShowInAtlasField`, under the suzerain; its state from `ui/utils/atlasBox` |

**Three readings of the rule made while building, the dev's to overturn:**

1. **The default at N-2 reads the direct suzerain's rank** — « kingdom » — and not the sovereign's « empire »: the
   Holy Roman Empire of 1200 carries no rank in its registry (measured 28/11), and the table's intent is *a king's
   direct vassal is shown*. The two readings agree wherever the sovereign is ranked an empire.
2. **The field is not read on a sovereign**: it has no box, nothing stands above it to be folded into. **A direct
   vassal has the box since 2026-11-29**, ticked while untouched — the dev, seeing the atlas's close-up of Germany:
   the Empire of 1200 has 108 direct vassals drawn (34 counties, 30 principalities, 15 duchies, 12 lordships…), all
   shown by the rule of the 28th, which this replaces for N-1. *« La case seule pour l'instant »*: no default by rank.
3. **An open outline of a folded territory is not drawn**; a dressed pair naming a folded territory becomes its receiver's.

**Measured on the maps (28/11)**: 1100 folded 5 drawn territories — the marches of Verona and Tuscany, Spoleto and Romagna
into the Kingdom of Italy, because that kingdom carried no rank in 1100's registry, and the Abodrites into Saxony.
**The dev, 2026-11-29**: Italy's vassals are to show as Germany's and Arles's do — its rank written (`c66a4ed7`) — and
the Abodrites stay folded;
the detailed 1200 folds 54 of its 336 claims. **It does not make 1200 load**: most of its territories are direct vassals,
shown by the rule — the cost is the bands and the names computed at each load, another remedy (their bake).
