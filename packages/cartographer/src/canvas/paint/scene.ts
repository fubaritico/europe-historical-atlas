import { handFor } from '@europe-historical-atlas/core/data/borderHands'
import { isRingOpen } from '@europe-historical-atlas/core/data/outlines'
import { isHatched, stripeInks } from '@europe-historical-atlas/core/data/overlapHatches'
import { paintRanks } from '@europe-historical-atlas/core/data/paintOrder'
import { uncolouredIds } from '@europe-historical-atlas/core/data/territoryColours'
import {
  idsOnMap,
  isIdentified,
  sameTerritory,
} from '@europe-historical-atlas/core/data/territoryMatch'
import {
  asSeenAcrossTribes,
  isTribeEdge,
  tribeIds,
  unfilledIds,
} from '@europe-historical-atlas/core/data/tribes'
import { isParallelogram } from '@europe-historical-atlas/core/editor/imageGeometry'
import { MESH_CELLS, imageMesh, meshOutline } from '@europe-historical-atlas/core/editor/imageMesh'
import { edgeMiddle } from '@europe-historical-atlas/core/editor/imageTransform'
import { imageAffine } from '@europe-historical-atlas/core/editor/referenceImage'

import { lonLatToBackdrop, remapToScreen } from '../../viewport/projection'
import { backdropToScreen } from '../../viewport/viewport'

import type { CityAlert } from './cityPainter'
import type { ImageOnScreen } from './imagePainter'
import type { ScreenMesh } from './meshTriangles'
import type { BorderKind, CanvasScene } from './painter'
import type { TerritoryRings } from '../../geometry/fillHit'
import type { Rect } from '../../geometry/marquee'
import type { VectorLayers } from '../../loaders/vectorLayers'
import type { LayerSettings } from '../../state/layersSlice'
import type { BackdropFrame } from '../../viewport/projection'
import type { Point, Viewport } from '../../viewport/viewport'
import type { OverlapPiece } from '../overlapCache'
import type { ReferenceImageDesk } from '../referenceImageDesk'
import type { DerivedBorder } from '@europe-historical-atlas/core/data/derivedBorders'
import type { TerritoryIds } from '@europe-historical-atlas/core/data/territoryMatch'
import type { YearDocument } from '@europe-historical-atlas/core/data/yearDocument'
import type { ReferenceImage } from '@europe-historical-atlas/core/editor/referenceImage'

/**
 * The adapter from the document to what gets painted.
 *
 * **It exists so that this does not end up in a component.** Turning a document and a viewport into a
 * list of screen positions is data in, data out — the exact shape `rules/modular-architecture.md` says
 * belongs in a module rather than in a closure, and the defect it names ARCH-012 after. A component that
 * projected its own anchors would be a component no test could exercise with a literal.
 *
 * **It is the only place that resolves a ring's indices into coordinates**, which is where the format's
 * whole point lives: an anchor held by two rings is the same *integer* in two lists, so it is projected
 * once and appears in both outlines. Resolving to coordinates earlier — which is what `RegionPayload`
 * does — is what loses the sharing.
 */

/** Everything the scene needs beyond the document. */
export interface SceneInputs {
  /**
   * The anchor table **already in backdrop pixels**, parallel to `document.anchors`.
   *
   * Handed in rather than computed, because this is the expensive half — a `log(tan(…))` per anchor — and
   * it only changes when an anchor does. The caller caches it against the edition's version counter (see
   * `canvas/anchorCache.ts`); what happens here is the cheap affine remap through the view.
   */
  anchorsInBackdrop: readonly (readonly [number, number])[]
  /** The backdrop's coordinate system — the reference frame. */
  frame: BackdropFrame
  /** The current view. */
  viewport: Viewport
  /** Which anchors are selected, by index into the document's table. */
  selected: ReadonlySet<number>
  /** The edge the white arrow selected, by its two anchors' indices (CARTO-397); absent when none is. */
  selectedEdge?: readonly [number, number] | null
  /** Which anchors get a handle, by index — see {@link CanvasScene.handles}. */
  handles: readonly number[]
  /** Which anchors get a snap dot, by index — see {@link CanvasScene.snapAnchors}. */
  snapAnchors: readonly number[]
  /** The aimed territory's extent outline, as runs of anchor indices — see {@link CanvasScene.extentOutline}. */
  extentOutline: readonly (readonly number[])[]
  /** The document's borders, derived from its shared anchors (`core/editor/derivedBorders`). */
  borders: readonly DerivedBorder[]
  /** What `{Layers}` shows, and how opaque. */
  layers: LayerSettings
  /** Each territory's colour, by id — see `core/editor/territoryColours`. */
  colours: ReadonlyMap<string, string>
  /**
   * Each tribe's fading colour as an image over its box **in backdrop pixels**, back to front — made once per
   * version of the document by the caller (`canvas/tribeFeatherCache`), remapped through the view here.
   */
  tribeFeathers: readonly { image: CanvasImageSource; box: Rect }[]
  /**
   * Each vassal's band as an image over its box **in backdrop pixels**, by the claim it fills (ATLAS-398) — made once
   * per version by the caller (`canvas/vassalBandCache`), laid on that claim's fill here.
   */
  vassalBands: ReadonlyMap<YearDocument['claims'][number], { image: CanvasImageSource; box: Rect }>
  /** The baked terrain, or `null` while it is still being baked. */
  backdropImage: CanvasImageSource | null
  /** The reference images (CARTO-697), back to front, in backdrop pixels — projected through the view here. */
  images: readonly ReferenceImage[]
  /** The decoded pixels of those images, by id. */
  imageDesk: Pick<ReferenceImageDesk, 'get'> & Partial<Pick<ReferenceImageDesk, 'layer'>>
  /** Whether the images are being edited: the drawing is then left unpainted. */
  imageMode: boolean
  /** The image selected, by id, or `null`. */
  selectedImage: string | null
  /** The baked terrain over the water only (CORE-421), or `null` while it is still being baked. */
  seaImage: CanvasImageSource | null
  /**
   * The coastline and the rivers, **already in backdrop pixels**, or `null` before they have loaded.
   *
   * Passed straight through rather than remapped like the anchors, and `painter.ts`'s `CanvasScene`
   * header says why: at 125 000 points the affine belongs in the canvas's transform, not in a `map()`
   * that allocates on every pointer move.
   */
  vectorLayers: VectorLayers | null
  /**
   * The cities `{Cities}` shows (CARTO-193), with their positions in longitude and latitude and the Wikidata id of the
   * territory holding each by the sources, or `null` when none is entered.
   */
  cities: readonly {
    readonly name: string
    readonly lonLat: Point
    /** The registry id of the territory whose colour fills its point, or `null` for a hollow one. */
    readonly holder: string | null
    /** What its point says: a holder to enter, the map to correct, or `null` when all is well (CARTO-389). */
    readonly alert: CityAlert | null
    /** In a disputed zone, the registry id of the territory it shares the ground with; `null` otherwise (CARTO-511). */
    readonly sharedWith: string | null
  }[]
  /** Whether the cities are drawn as points in their holder's colour, rather than as a dot and its name. */
  citiesAsPoints: boolean
  /**
   * Where the territories' outlines overlap (CARTO-364), each piece **in backdrop pixels** with the territories covering it —
   * computed once per version by the caller (`canvas/overlapCache`), remapped through the view here.
   */
  overlaps: readonly OverlapPiece[]
}

/**
 * The colour of the territory holding a city — the one `cityVerdict.paintedHolder` names, by Wikidata id or CMS territory
 * number (CARTO-450) — painted on the city's point, so a point of one colour on another's ground shows at once (the
 * dev, 2026-11-05).
 * @param colours - each territory's colour, by id
 * @param holder - the registry id of the territory to paint, or `null` when the map has none
 * @returns the colour, or `null` when none is to paint
 */
export function holderColour(
  colours: ReadonlyMap<string, string>,
  holder: string | null
): string | null {
  return holder === null ? null : (colours.get(holder) ?? null)
}

/**
 * The territory of the map that is a holder's territory — by the rule of the verdict (`core/data/territoryMatch`):
 * Wikidata when both carry an id, the CMS territory's number otherwise (CARTO-591) — for its dot and bubble in
 * `{Cities}` (CARTO-367).
 * @param document - the map
 * @param holder - the holder's ids by the sources, at least one of them set
 * @returns the first territory that is it, or `undefined` when none of the map is
 */
export function territoryCarrying(
  document: YearDocument,
  holder: TerritoryIds
): YearDocument['territories'][number] | undefined {
  return document.territories.find(
    (each) => isIdentified(idsOnMap(each)) && sameTerritory(idsOnMap(each), holder)
  )
}

/**
 * Where the whole backdrop sits on screen.
 *
 * The backdrop *is* the coordinate system, so its rectangle is simply its own grid through the view —
 * corner (0, 0) to corner (width, height). Nothing projects, because nothing needs to: this is the one
 * object whose pixels the viewport is defined against.
 * @param frame - the backdrop's coordinate system
 * @param inputs - the view
 * @returns the rectangle in screen pixels
 */
export function backdropRect(frame: BackdropFrame, inputs: SceneInputs): Rect {
  const [left, top] = backdropToScreen(inputs.viewport, [0, 0])
  const [right, bottom] = backdropToScreen(inputs.viewport, [frame.size.width, frame.size.height])
  return { x: left, y: top, width: right - left, height: bottom - top }
}

/**
 * The outlines of everything the document claims, as runs of screen positions.
 *
 * Every ring of every claim, flattened: the painter strokes outlines and has no interest in who holds
 * them. Who holds what is `{Territories}`'s question, and it reads the document directly.
 * @param document - the document to read
 * @param anchors - the projected anchor table, parallel to `document.anchors`
 * @param which - every outline, the closed ones only, or the open ones only (`open-outlines.md`)
 * @returns one run of positions per ring
 */
export function projectedRings(
  document: YearDocument,
  anchors: readonly Point[],
  which: 'all' | 'closed' | 'open' = 'all'
): Point[][] {
  const rings: Point[][] = []
  for (const claim of document.claims) {
    for (const [at, ring] of claim.rings.entries()) {
      // The fills take every outline, an open one closed by the line between its ends; the strokes split them.
      if (which !== 'all' && isRingOpen(claim, at) !== (which === 'open')) continue
      const run: Point[] = []
      for (const index of ring) {
        const point = anchors[index]
        // An index with no anchor cannot be produced by any operation — `removeTerritory` drops a claim,
        // never a point — so dropping it here is not a fallback for a case that happens. It keeps a
        // corrupt file from throwing inside a paint, where there is nothing useful to say about it.
        if (point !== undefined) run.push(point)
      }
      rings.push(run)
    }
  }
  return rings
}

/**
 * The claims back to front — the territories' `paintOrder`, the same function the atlas paints by
 * (`s16`), so the Cartographer and the atlas show one map. A claim naming a territory the registry lacks is
 * left out: it is not painted, and `documentFaults` reports it once per version.
 * @param document - the document to read
 * @returns the claims, back to front
 */
export function claimsInPaintOrder(document: YearDocument): YearDocument['claims'] {
  const rank = paintRanks(document.territories)
  return (
    document.claims
      .filter((claim) => rank.has(claim.territory))
      // Every claim left has a rank (the filter above); `?? 0` only satisfies the indexed lookup.
      .sort((a, b) => (rank.get(a.territory) ?? 0) - (rank.get(b.territory) ?? 0))
  )
}

/**
 * Each claim's rings in its territory's colour, in painting order — the claims of one kind only: the
 * territories that are filled, or the tribes, which are not (`core/editor/tribes`).
 *
 * A claim whose territory has no colour in the map is skipped: `territoryColours` gives one to every territory of
 * the registry but an uncoloured one (CARTO-445), which is meant to show bare; any other miss is a claim naming a
 * territory the registry lacks — which the file could not have been opened with, and which painting in an invented
 * colour would hide.
 * @param document - the document to read
 * @param anchors - the projected anchor table, parallel to `document.anchors`
 * @param colours - each territory's colour, by id
 * @param tribal - the ids of the year's tribes
 * @param tribes - `true` for the tribes' claims, `false` for everyone else's
 * @returns one entry per claim of that kind
 */
function colouredClaims(
  document: YearDocument,
  anchors: readonly Point[],
  colours: ReadonlyMap<string, string>,
  tribal: ReadonlySet<string>,
  tribes: boolean
): { claim: YearDocument['claims'][number]; rings: Point[][]; colour: string }[] {
  const out: { claim: YearDocument['claims'][number]; rings: Point[][]; colour: string }[] = []
  for (const claim of claimsInPaintOrder(document)) {
    const colour = colours.get(claim.territory)
    if (colour === undefined || tribal.has(claim.territory) !== tribes) continue
    out.push({ claim, rings: projectedRings({ ...document, claims: [claim] }, anchors), colour })
  }
  return out
}

/**
 * A band's box on screen, through the view.
 * @param box - the box, in backdrop pixels
 * @param viewport - the current view
 * @returns the rectangle, in screen pixels
 */
function boxOnScreen(box: Rect, viewport: Viewport): Rect {
  const [left, top] = backdropToScreen(viewport, [box.x, box.y])
  const [right, bottom] = backdropToScreen(viewport, [box.x + box.width, box.y + box.height])
  return { x: left, y: top, width: right - left, height: bottom - top }
}

/**
 * Each claim's rings as one fill in its territory's colour — **a tribe's excepted**: a tribe is not yet
 * sovereign, and a fill is the mark of sovereignty (the dev, 2026-10-15); nor a distant country's (CARTO-447).
 * @param document - the document to read
 * @param anchors - the projected anchor table, parallel to `document.anchors`
 * @param colours - each territory's colour, by id
 * @param unfilled - the ids of the territories drawn with no fill — the peoples and the distant countries (`unfilledIds`),
 *   built once per scene; never `tribeIds`, which leaves the distant countries out
 * @param bands - each vassal claim's band (ATLAS-398) and the view it is laid through
 * @param bands.images - each band, in backdrop pixels, by the claim it fills; a claim with none is filled whole
 * @param bands.viewport - the current view, for the bands' boxes
 * @returns one fill per claim of a territory that is filled, a vassal's with its band
 */
export function projectedFills(
  document: YearDocument,
  anchors: readonly Point[],
  colours: ReadonlyMap<string, string>,
  unfilled: ReadonlySet<string>,
  bands: { images: SceneInputs['vassalBands']; viewport: Viewport }
): CanvasScene['fills'][number][] {
  return colouredClaims(document, anchors, colours, unfilled, false).map(
    ({ claim, rings, colour }) => {
      const band = bands.images.get(claim)
      return band === undefined
        ? { rings, colour }
        : {
            rings,
            colour,
            band: { image: band.image, rect: boxOnScreen(band.box, bands.viewport) },
          }
    }
  )
}

/**
 * Each tribe's fade on screen — its image, where its box lands through the view. The images are made once
 * per version of the document (`canvas/tribeFeatherCache`); only this cheap remap runs per repaint.
 * @param feathers - each tribe's image and its box, in backdrop pixels
 * @param viewport - the current view
 * @returns each image with its rectangle in screen pixels
 */
export function projectedTribeFeathers(
  feathers: SceneInputs['tribeFeathers'],
  viewport: Viewport
): CanvasScene['tribeFeathers'] {
  return feathers.map(({ image, box }) => ({ image, rect: boxOnScreen(box, viewport) }))
}

/**
 * Each claim's rings with the territory that holds them, in painting order — what the white arrow's click
 * in a fill is tested against (`geometry/fillHit`).
 * @param document - the document to read
 * @param anchors - the projected anchor table, parallel to `document.anchors`
 * @returns one entry per claim
 */
export function projectedTerritories(
  document: YearDocument,
  anchors: readonly Point[]
): TerritoryRings[] {
  // A claim naming a territory the registry lacks is not painted (`projectedFills`), so it is not
  // selectable either (QUAL-002); and the order is the paint order, so a click lands on the fill seen.
  // A tribe is listed too, though it has no fill: a click inside its outline selects it, which is the only
  // way to select one with the white arrow (review QUAL-004, 2026-10-16).
  return claimsInPaintOrder(document).map((claim) => ({
    territory: claim.territory,
    rings: projectedRings({ ...document, claims: [claim] }, anchors),
  }))
}

/**
 * Which of the atlas's three strokes a border takes (CARTO-602): the frontier against unclaimed ground, the vassals'
 * line between a vassal and its lord or two vassals of one lord, a state's border against another lineage.
 * @param relation - the border's relation, as derived
 * @returns its stroke
 */
function borderKindOf(relation: DerivedBorder['relation']): BorderKind {
  if (relation === 'unclaimed') return 'frontier'
  return relation === 'vassal' || relation === 'co-vassal' ? 'vassal' : 'state'
}

/**
 * Each border as the painter takes it: its run on screen, and the hand it is drawn in. A border with a
 * tribe's edge alone — two tribes, or a tribe against the sea or unclaimed ground — is left out: the tribe's
 * fading colour is its limit there. One between a tribe and a state is drawn, the state's (`core/editor/tribes`).
 * @param borders - the derived borders
 * @param anchors - every anchor, projected
 * @param tribes - the ids of the year's tribes
 * @returns the borders to paint
 */
export function projectedBorders(
  borders: readonly DerivedBorder[],
  anchors: readonly Point[],
  tribes: ReadonlySet<string>
): CanvasScene['borders'] {
  return (
    borders
      .filter((border) => !isTribeEdge(border, tribes))
      // Across a tribe a state shows its frontier, never a border between two states.
      .map((border) => asSeenAcrossTribes(border, tribes))
      .map((border) => ({
        points: border.run
          .map((index) => anchors[index])
          .filter((point): point is Point => point !== undefined),
        hand: handFor(border),
        kind: borderKindOf(border.relation),
        layer: border.relation === 'unclaimed' ? ('unclaimed' as const) : ('borders' as const),
      }))
  )
}

/**
 * Each overlap on screen, in the colours of the territories covering it, in turn (CARTO-364). **A territory drawn with no
 * fill lays an empty stripe** (CORE-486, the dev, 2026-11-19: the Karelians half Novgorod's, half no one's): the bare
 * relief between the others' stripes, as the atlas does (`core/data/overlapHatches`). A territory with no colour that is
 * not one of those is one the registry lacks — not painted (`projectedFills`), so it lays no stripe at all. A piece
 * left with fewer than two stripes, or with no colour, is no longer an overlap on screen.
 * @param overlaps - the overlaps, in backdrop pixels
 * @param colours - each territory's colour, by id
 * @param uncoloured - the territories drawn with no fill (`uncolouredIds`)
 * @param viewport - the current view
 * @returns the pieces to hatch
 */
export function projectedHatches(
  overlaps: SceneInputs['overlaps'],
  colours: ReadonlyMap<string, string>,
  uncoloured: ReadonlySet<string>,
  viewport: Viewport
): CanvasScene['hatches'] {
  return overlaps.flatMap(({ territories, rings }) => {
    // The territories the registry lacks lay no stripe at all, as before CORE-486.
    const { inks } = stripeInks(territories, { colours, uncoloured })
    if (!isHatched(inks)) return []
    return [
      {
        rings: rings.map((ring) => ring.map((point) => backdropToScreen(viewport, point))),
        colours: inks,
      },
    ]
  })
}

/**
 * The scene's hatches: the overlaps through the view, a territory drawn with no fill laying an empty stripe.
 * @param document - the document, whose territories say which have no fill
 * @param inputs - the overlaps, the colours and the view
 * @returns the pieces to hatch
 */
function sceneHatches(document: YearDocument, inputs: SceneInputs): CanvasScene['hatches'] {
  return projectedHatches(
    inputs.overlaps,
    inputs.colours,
    uncolouredIds(document.territories),
    inputs.viewport
  )
}

/**
 * The reference images on screen: each one's decoded pixels carried through the view — by one affine map for a flat image,
 * by a mesh when it is bent or in perspective (EHA-699) — with the outline and the handles of the one selected.
 * An image whose pixels are not held is left out — the opening of a file sets them before it adds the image, so the
 * case is a defect the store's list would show, and drawing nothing is the honest picture of it.
 * @param images - the images, in backdrop pixels, back to front
 * @param bitmaps - where their decoded pixels are
 * @param viewport - the view
 * @param selected - the id of the image selected, whose frame is given, or `null`
 * @returns the images to paint, back to front
 */
export function projectedImages(
  images: readonly ReferenceImage[],
  bitmaps: Pick<ReferenceImageDesk, 'get'>,
  viewport: Viewport,
  selected: string | null
): ImageOnScreen[] {
  return images.flatMap((held) => {
    if (held.hidden === true) return []
    const image = bitmaps.get(held.id)
    if (image === null) return []
    const mesh = screenMeshOf(held, viewport)
    return [
      {
        image,
        natural: held.natural,
        affine: imageAffine(held, (point) => backdropToScreen(viewport, point)),
        alpha: held.opacity / 100,
        mesh,
        // A locked image keeps its frame, so the author sees which image the panels set, but no handle: the hand goes
        // through it (CARTO-708).
        handles: held.id === selected && held.locked !== true ? handlesOf(held, viewport) : null,
        frame:
          held.id === selected
            ? mesh === null
              ? held.corners.map((corner) => backdropToScreen(viewport, corner))
              : meshOutline(mesh)
            : null,
      },
    ]
  })
}

/**
 * What the scene says of the reference images: each on screen, and the layer a translucent mesh is painted on.
 * @param inputs - the images, the desk that holds their pixels and layer, the view and the selection
 * @returns the scene's `images`, and its `imageLayer` when the desk has one
 */
function imagesOf(
  inputs: Pick<SceneInputs, 'images' | 'imageDesk' | 'viewport' | 'selectedImage'>
): Pick<CanvasScene, 'images' | 'imageLayer'> {
  const images = projectedImages(
    inputs.images,
    inputs.imageDesk,
    inputs.viewport,
    inputs.selectedImage
  )
  return inputs.imageDesk.layer === undefined
    ? { images }
    : { images, imageLayer: inputs.imageDesk.layer }
}

/**
 * The handles of the image selected, on screen: its four corners and the middle of each side.
 * @param held - the image
 * @param viewport - the view
 * @returns eight points
 */
function handlesOf(held: ReferenceImage, viewport: Viewport): Point[] {
  const middles = [0, 1, 2, 3].map((edge) => edgeMiddle(held.corners, edge))
  return [...held.corners, ...middles].map((point) => backdropToScreen(viewport, point))
}

/**
 * The mesh that carries an image onto the screen, for the images one affine map cannot paint: one with an envelope or a
 * perspective (EHA-699).
 * @param held - the image
 * @param viewport - the view
 * @returns the mesh on screen, or `null` for an image its corners carry exactly
 */
function screenMeshOf(held: ReferenceImage, viewport: Viewport): ScreenMesh | null {
  if (held.warp === undefined && held.stretch === undefined && isParallelogram(held.corners))
    return null
  const { columns, rows, points } = imageMesh(held, MESH_CELLS, MESH_CELLS)
  return { columns, rows, points: points.map((point) => backdropToScreen(viewport, point)) }
}

/**
 * The baked terrain and its sea, and where the backdrop lies on screen.
 * @param inputs - the frame, the view and the images
 * @returns the backdrop on screen, or `null` while it is still being baked
 */
function backdropOnScreen(inputs: SceneInputs): CanvasScene['backdrop'] {
  if (inputs.backdropImage === null) return null
  return {
    image: inputs.backdropImage,
    sea: inputs.seaImage,
    rect: backdropRect(inputs.frame, inputs),
  }
}

/**
 * Everything to paint, for one document and one view.
 *
 * The anchors are remapped **once** and the rings read that result, which is what keeps a shared anchor
 * a single position rather than two that could drift apart.
 * @param document - the document to draw
 * @param inputs - the frame, the view, the selection and the zone's name
 * @returns the scene the painter takes
 */
export function buildScene(document: YearDocument, inputs: SceneInputs): CanvasScene {
  const anchors = remapToScreen(inputs.anchorsInBackdrop, inputs.viewport)
  // Two sets (CARTO-447): what is not filled — the peoples and the distant countries — and the peoples alone, whose
  // borders between them are not drawn; a distant country keeps its borders.
  const unfilled = unfilledIds(document.territories)
  const tribes = tribeIds(document.territories)
  return {
    backdrop: backdropOnScreen(inputs),
    imageMode: inputs.imageMode,
    ...imagesOf(inputs),
    rings: projectedRings(document, anchors, 'closed'),
    openRings: projectedRings(document, anchors, 'open'),
    fills: projectedFills(document, anchors, inputs.colours, unfilled, {
      images: inputs.vassalBands,
      viewport: inputs.viewport,
    }),
    tribeFeathers: projectedTribeFeathers(inputs.tribeFeathers, inputs.viewport),
    anchors,
    borders: projectedBorders(inputs.borders, anchors, tribes),
    layers: inputs.layers,
    handles: inputs.handles,
    snapAnchors: inputs.snapAnchors,
    extentOutline: inputs.extentOutline.map((run) =>
      run.flatMap((index) => {
        const point = anchors[index]
        return point === undefined ? [] : [point]
      })
    ),
    selected: inputs.selected,
    selectedEdge: inputs.selectedEdge ?? null,
    cities: inputs.cities.map(({ name, lonLat, holder, alert, sharedWith }) => ({
      name,
      at: backdropToScreen(inputs.viewport, lonLatToBackdrop(lonLat, inputs.frame)),
      // Read only as points: a named city's dot keeps its ink.
      colour: inputs.citiesAsPoints ? holderColour(inputs.colours, holder) : null,
      alert: inputs.citiesAsPoints ? alert : null,
      sharedColour: inputs.citiesAsPoints ? holderColour(inputs.colours, sharedWith) : null,
    })),
    citiesAsPoints: inputs.citiesAsPoints,
    hatches: sceneHatches(document, inputs),
    hatchOrigin: backdropToScreen(inputs.viewport, [0, 0]),
    vectors:
      inputs.vectorLayers === null
        ? null
        : {
            coast: inputs.vectorLayers.coast,
            rivers: inputs.vectorLayers.rivers,
            scale: inputs.viewport.scale,
            originX: inputs.viewport.originX,
            originY: inputs.viewport.originY,
          },
  }
}
