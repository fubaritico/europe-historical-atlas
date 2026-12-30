/**
 * The Cartographer's working format: **one folder per year, three files inside it.**
 *
 * `registry.json` says who exists that year, `territories.json` what they hold, `borders.json` how their
 * limits are dressed. Nothing is shared between years and no file refers to another folder — decided
 * 2026-09-27, and the reason is that the link between two dates is made by the reader, not by the data
 * (`files/plans/cartographer/format.md`).
 *
 * **The one idea to carry away**: a ring is a list of *anchor indices*, never a list of coordinates. Two
 * rings holding the same run of indices are the same points, so a sliver cannot appear between them —
 * there is nothing to drift apart.
 *
 * **Why Zod here and hand-written readers for the four original assets.** Roadmap chapter 07 chose guards
 * over a library and named the case that would reverse it: the contribution tooling, which is this. Three
 * nested formats that the editor *writes* as well as reads is where a schema earns its weight — and the
 * chapter's own objection to guards ("the guard can drift from the type it guards") is what this file
 * would otherwise have created. Measured first: the worker's import graph never reaches a reader, so
 * nothing here can land in the 13.5 kB compute chunk the CI guards.
 *
 * **Types are declared, not inferred.** `z.infer` would drop every field's documentation, which this
 * codebase requires on any exported interface. Each schema is annotated `z.ZodMiniType<T>` instead, so a
 * schema that stops producing its type fails the build — drift prevented from the other direction.
 *
 * **Every object is strict**: an unrecognised key is an error, not something stripped in silence. A
 * hand-authored file with `colours` for `colour` would otherwise lose a pinned colour with nothing said,
 * which is the plausible-substitution failure `rules/error-handling.md` singles out.
 *
 * **`zod/mini` rather than the chained API, and it is measured.** Same validation, a functional shape —
 * `z.string().check(z.minLength(1))` here, `z.string().min(1)` in the classic build; `z.nullable(x)` rather
 * than `x.nullable()`, which is a function and not a method. Probed on 2026-09-27 by importing one schema
 * into the atlas and building: the classic build costs **+25.10 kB gzipped**, mini **+5.82 kB**, against a
 * 185.68 kB bundle. Verbosity for 19 kB is a trade this project takes — the splash screen's whole
 * silhouette cost 4.3 kB.
 */

import { z } from 'zod/mini'

import { CLOSED_RING_FLOOR, OPEN_RING_FLOOR } from './ringFloors'
import { WIKIDATA_ID } from './wikidataId'

/**
 * The colour of a territory drawn with its borders and its name but no fill (CARTO-445, the dev, 2026-11-14): its history
 * is not told — too far, no direct dealings with Europe. No palette slot, no tint, no hatch, in both applications.
 */
export const NO_COLOUR = 'none'

/** A colour as a map holds one: a six-digit hex string, or {@link NO_COLOUR} — the CMS's territories' too (CMS-832). */
export const mapColourSchema: z.ZodMiniType<string> = z.union([
  z.string().check(z.regex(/^#[0-9a-fA-F]{6}$/, 'should be a #rrggbb hex colour')),
  z.literal(NO_COLOUR),
])

/** A pinned colour, or `null`. */
const hexColour = z.nullable(mapColourSchema)

/**
 * Whether a territory's colour is {@link NO_COLOUR}.
 * @param colour - the territory's `colour`
 * @returns `true` when it is drawn with no fill
 */
export function isUncoloured(colour: string | null): boolean {
  return colour === NO_COLOUR
}

/** A Wikidata entity id. Checked in shape only — we never resolve it. */
const wikidataId = z.nullable(
  z.string().check(z.regex(WIKIDATA_ID, 'should be a Wikidata id like Q70972'))
)

/** A year, negative for BCE. Whole, because this project authors years and not instants. */
const year = z.int()

/** An index into a year's `anchors` array. */
const anchorIndex = z.int().check(z.nonnegative())

/**
 * One territory, valid for the year of the file it sits in.
 *
 * Every field is that year's truth and is written once in it. A name is a string, not a dated list: two
 * years are two files, so *regnum Francorum* in 1100 and *Royaume de France* in 1659 need no machinery to
 * tell apart.
 */
export interface YearTerritory {
  /** Ours, readable, unique within this year. Never a display name. */
  id: string
  /** The name that year, as it was written — "Reaume de France" is period spelling, not a typo. */
  name: string
  /**
   * The French name the atlas writes on the map where the full one does not fit — « England » for « Kingdom of England »
   * (CARTO-307, the dev, 2026-10-29: a usage name entered with the territory, as in Crusader Kings). **Absent when the
   * author has given none**: the atlas then writes the CMS's short name in the language of the name, else the name
   * without its title, and says so in the console (`territoryName.territoriesInLanguage`).
   *
   * **Optional, as every field added since the first years were saved**: the first ones are written `null` when empty,
   * but a required field would have made every year saved before it invalid — a new format version and 1100's 137
   * territories to convert. Absent, older files read as they are, and a territory carries it from the first save that gives it
   * one.
   */
  shortName?: string
  /**
   * Its name in English (CARTO-843, the dev, 2026-12-30: the same information on the map and in the CMS) — {@link
   * YearTerritory.name} is the French one. The atlas writes the CMS's name where the territory is tied to it, this one where it
   * is not. Absent when none was given.
   */
  nameEn?: string
  /**
   * The same short name in English (CARTO-840, the dev, 2026-12-30: one a language, on the map and in the CMS alike).
   * {@link YearTerritory.shortName} is the French one. Absent when none was given.
   */
  shortNameEn?: string
  /**
   * The short name written everywhere, even where the full one fits — the dev, 2026-10-29, for the Obotrites, whose
   * full name fits and makes *« un super gros nom »*: *« je veux avoir le choix […] forcer le nom court »*. **Absent
   * unless forced**, optional for the same reason as {@link YearTerritory.shortName}.
   */
  forceShortName?: true
  /**
   * Its dignity: `empire`, `kingdom`, `duchy`, `county`… OHM's `border_type`.
   *
   * Left open rather than a union: OHM is a wiki, the vocabulary grows, and a closed union would reject
   * real data. Measured 2026-09-27 — only 28 of the 52 territories alive at 1100 carry one at all.
   */
  rank: string | null
  /** Its standing: `country`, `personal_union`, `condominium`… OHM's `place`, and ours, `tributary` (`data/tributary`). Open, for the same reason. */
  status: string | null
  /**
   * The id, **in this same file**, of the territory it owes homage to. `null` when it owes nobody.
   *
   * A plain field because the file is one year: in 1100 Aquitaine owes France and the 1100 registry says
   * so; in 1260 it does not and the 1260 registry does not. A rear-vassal is a chain of these.
   */
  suzerain: string | null
  /**
   * When the territory began.
   *
   * **A fact about the territory, not a reference to another file** — which is the distinction that keeps it
   * here: it is read against this same file's `year`, and that is what warns "this territory did not exist in
   * 1110" after a year is derived from an earlier one.
   */
  existsFrom: number | null
  /** When it ended. `null` = it outlives this year as far as we know. */
  existsTo: number | null
  /**
   * A pinned colour as a hex string; `null` leaves it to the palette by adjacency; {@link NO_COLOUR} gives it no fill
   * at all (CARTO-445).
   */
  colour: string | null
  /**
   * Wikidata `Q…`, for **checking** that two entries mean the same territory — never for identity.
   *
   * Measured 2026-09-27: OHM gives each period its own Q-id, so grouping by it split the Kingdom of France
   * into four. It identifies a territory *during a period*, which is not a territory.
   */
  wikidata: string | null
  /**
   * The number of its territory in the CMS (CARTO-450) — what a city's chain finds it by where it has no Wikidata id:
   * the Thuringia of 1100 has no fair item. Absent when none is chosen.
   */
  cmsId?: number
  /**
   * Whether the atlas's general map shows it, **when the author said so** — the box « Montrer dans l'atlas » of the
   * Cartographer's form (CARTO-588, the dev, 2026-11-28: a choice of display, never a loss of data). `false`, it is
   * folded into its first suzerain shown (`data/atlasFold`); `true`, it is shown where the rule would fold it.
   * **Absent, the rule decides** by its depth in the homage chain (`data/atlasDisplay`), and it is not read on a
   * sovereign, which is always shown. Optional for the same reason as
   * {@link YearTerritory.shortName}.
   */
  showInAtlas?: boolean
  /**
   * Whether the atlas writes its name, **when the author said so** — the box « Afficher le nom » of the Cartographer's
   * form (CARTO-599, the dev, 2026-11-29, before the hundred principalities of 1200's Empire: the names shown are
   * chosen by hand, territory by territory). `false`, the atlas writes no name for it at any level; its fill and its borders
   * do not change. **Absent, the name is written** — read through `isNameShown` (`data/shortName`). Optional for the
   * same reason as {@link YearTerritory.shortName}.
   */
  showName?: boolean
  /**
   * How it is drawn, **when the author said so** — the field « Style » of the Cartographer's form (CARTO-841, the dev,
   * 2026-12-30: the rank says what the territory is, the style how it is drawn — a khanate drawn as a tribe 4 stays a
   * khanate). **Absent, its rank decides** (`data/tribes.tribeStyleOf`). A matter of this map alone: never synchronised
   * with the CMS. Optional for the same reason as {@link YearTerritory.shortName}.
   */
  style?: TerritoryStyle
}

/**
 * The ways a territory can be drawn (CARTO-841): `filled`, a state — sovereign or vassal by whom it owes, never by its
 * style; the four tribes, `band`, `margin`, `outlined` and `wide` (tribes 1 to 4); `name`, a people known by its name
 * alone; `distant`, a distant country. What each looks like is `data/tribes`'.
 */
export const TERRITORY_STYLES = [
  'filled',
  'band',
  'margin',
  'outlined',
  'wide',
  'name',
  'distant',
] as const

/** One of {@link TERRITORY_STYLES}. */
export type TerritoryStyle = (typeof TERRITORY_STYLES)[number]

/** {@link YearTerritory}. */
export const yearTerritorySchema: z.ZodMiniType<YearTerritory> = z.strictObject({
  id: z.string().check(z.minLength(1)),
  name: z.string().check(z.minLength(1)),
  shortName: z.exactOptional(z.string().check(z.minLength(1))),
  nameEn: z.exactOptional(z.string().check(z.minLength(1))),
  shortNameEn: z.exactOptional(z.string().check(z.minLength(1))),
  forceShortName: z.exactOptional(z.literal(true)),
  rank: z.nullable(z.string()),
  status: z.nullable(z.string()),
  suzerain: z.nullable(z.string()),
  existsFrom: z.nullable(year),
  existsTo: z.nullable(year),
  colour: hexColour,
  wikidata: wikidataId,
  cmsId: z.exactOptional(z.int().check(z.gte(1))),
  showInAtlas: z.exactOptional(z.boolean()),
  showName: z.exactOptional(z.boolean()),
  style: z.exactOptional(z.enum(TERRITORY_STYLES)),
})

/** `<year>/registry.json` — who exists that year. */
export interface YearRegistry {
  /** Format version, so a reader can refuse a shape it does not know. */
  version: number
  /** The year, inside the file — not only in its folder's name. */
  year: number
  /** Every territory of that year. */
  territories: YearTerritory[]
}

/** {@link YearRegistry}. */
export const yearRegistrySchema: z.ZodMiniType<YearRegistry> = z.strictObject({
  version: z.int().check(z.gte(1)),
  year,
  territories: z.array(yearTerritorySchema),
})

/** Where a stretch of geometry came from, and under what terms. */
export interface YearProvenance {
  /** Referenced by `anchorSource` and by a border's `source`. */
  id: number
  /** What it is, in one clause — "Natural Earth 10m coastline", "reported by eye — Duby (reference)". */
  name: string
  /** What may be done with it — `public domain`, `CC0`, `fact`. */
  licence: string
}

/** {@link YearProvenance}. */
export const yearProvenanceSchema: z.ZodMiniType<YearProvenance> = z.strictObject({
  id: z.int().check(z.nonnegative()),
  name: z.string().check(z.minLength(1)),
  licence: z.string().check(z.minLength(1)),
})

/** What one territory holds that year, as rings of anchor indices. */
export interface YearClaim {
  /** An id from the same year's registry. No name here, ever. */
  territory: string
  /**
   * Every ring, outer and hole alike, each an ordered list of indices into {@link YearTerritories.anchors}.
   *
   * Which ring is a hole and which is a second piece is decided by inclusion, not declared — the same
   * even-odd contract the atlas already consumes. A closed ring holds three indices at least, an open one two
   * (`files/plans/cartographer/open-outlines.md`).
   */
  rings: number[][]
  /**
   * The positions in {@link rings} of the outlines left open — an outline the author stopped without closing it
   * (the dev, 2026-11-05). **Written only when there is one**, so a year with every outline closed reads and writes
   * byte for byte as before; absent, every ring is closed. Ascending, each once.
   */
  open?: number[] | undefined
}

/**
 * Whether a claim's open positions name rings it has, ascending and each once, and every ring holds its floor.
 * @param claim - the claim read
 * @returns `true` when it holds together
 */
export function claimHoldsTogether(claim: YearClaim): boolean {
  const open = claim.open ?? []
  const named = open.every(
    (at, i) => at < claim.rings.length && (i === 0 || at > (open[i - 1] ?? -1))
  )
  const floors = claim.rings.every(
    (ring, at) => ring.length >= (open.includes(at) ? OPEN_RING_FLOOR : CLOSED_RING_FLOOR)
  )
  return named && floors
}

/** {@link YearClaim}. */
export const yearClaimSchema: z.ZodMiniType<YearClaim> = z
  .strictObject({
    territory: z.string().check(z.minLength(1)),
    rings: z.array(z.array(anchorIndex).check(z.minLength(OPEN_RING_FLOOR))),
    open: z.optional(z.array(z.int().check(z.nonnegative())).check(z.minLength(1))),
  })
  .check(z.refine(claimHoldsTogether))

/** Ground the author left unclaimed on purpose, so the pre-publication check stops reporting it. */
export interface DeliberateGap {
  /** The ring enclosing it, as anchor indices. */
  ring: number[]
  /** Why it is empty — a no-man's-land between marches, a frontier zone. */
  reason: string
}

/** {@link DeliberateGap}. */
export const deliberateGapSchema: z.ZodMiniType<DeliberateGap> = z.strictObject({
  ring: z.array(anchorIndex).check(z.minLength(3)),
  reason: z.string().check(z.minLength(1)),
})

/** `<year>/territories.json` — what was held that year. */
export interface YearTerritories {
  /** Format version. */
  version: number
  /** The year. */
  year: number
  /** The sources the geometry was taken from. */
  sources: YearProvenance[]
  /** Every point of the year, once. **An anchor's id is its index in this array.** */
  anchors: [number, number][]
  /** Which source each anchor came from. Parallel to {@link anchors}, same length. */
  anchorSource: number[]
  /** What each territory holds. */
  claims: YearClaim[]
  /** Unclaimed ground declared on purpose. */
  deliberateGaps: DeliberateGap[]
}

/** {@link YearTerritories}. The anchors/anchorSource length agreement is a consistency check, not a schema one. */
export const yearTerritoriesSchema: z.ZodMiniType<YearTerritories> = z.strictObject({
  version: z.int().check(z.gte(1)),
  year,
  sources: z.array(yearProvenanceSchema),
  anchors: z.array(z.tuple([z.number(), z.number()])),
  anchorSource: z.array(z.int().check(z.nonnegative())),
  claims: z.array(yearClaimSchema),
  deliberateGaps: z.array(deliberateGapSchema),
})

/**
 * What a limit *is*, as an editorial fact.
 *
 * Ours and closed, unlike `rank` and `status`, because nothing outside this project supplies it.
 *
 * `indefinite` is `format.md`'s *undefined* renamed: as a string literal beside TypeScript's own
 * `undefined` it reads as a bug rather than as a cartographic statement about a boundary nobody fixed.
 */
export type BorderFact = 'agreed' | 'de-facto' | 'contested' | 'indefinite'

/** {@link BorderFact}. */
export const borderFactSchema = z.enum(['agreed', 'de-facto', 'contested', 'indefinite'])

/**
 * How a border is drawn, when the author says so rather than letting the rule decide.
 *
 * `null` on every field means "leave it to the derived rule". The vocabulary of `hand` is owned by the
 * editorial hands table, not by this type — a table's rows are data, and closing them into a union here
 * would mean editing code to add a stroke.
 */
export interface BorderDress {
  /** Which row of the editorial hands table draws it; `null` = let the derived relation choose. */
  hand: string | null
  /**
   * The ink of its stroke, `#rrggbb` — the core of a cased border, the whole of a single one (CARTO-665, the dev,
   * 2026-12-06: *"la couleur et l'épaisseur"*). Absent or `null` = the rule's. Absent in every file written before.
   */
  color?: string | null | undefined
  /**
   * A multiplier of the width the rule gives this stroke — `0.5` thin, `1.5` heavy (CARTO-665). A multiplier, not a
   * width, so it holds at every zoom and in both applications. Absent or `null` = the rule's.
   */
  weight?: number | null | undefined
  /**
   * How opaque its stroke is, from `0` to `1` — the author's own, in both applications (the dev, 2026-12-08: *"qu'on
   * puisse définir l'opacité dans le style de la frontière plutôt que par rapport à une constante"*). Absent or `null` =
   * the rule's opacity in the atlas, opaque in the Cartographer — as every border dressed before.
   */
  opacity?: number | null | undefined
  /**
   * Whether the atlas lays this dressing **close up only** — from the second level of detail on, where its borders turn
   * from the line seen from afar to the cased one —, the rule's line kept from afar (the dev, 2026-12-08). Absent,
   * `null` or `false` = at every level. The Cartographer, which shows the map close up, always draws it.
   */
  closeUpOnly?: boolean | null | undefined
  /** An id from the year's `sources`: where this border's course was read. */
  source: number | null
  /** Anything the author wants to say about it. */
  note: string | null
}

/** The weights the author may give a stroke — thin, the rule's, heavy, very heavy (CARTO-665). */
export const BORDER_WEIGHTS: readonly number[] = [0.5, 1, 1.5, 2]

/** A border dressed by naming its two owners — the whole boundary between them. */
export interface PairBorder extends BorderDress {
  /** Two ids from the same year's registry. The pair is unordered. */
  between: [string, string]
  /** What the limit is, as a fact. */
  type: BorderFact
}

/** The fields every dressed border carries. */
const borderDressFields = {
  hand: z.nullable(z.string().check(z.minLength(1))),
  color: z.optional(z.nullable(z.string().check(z.regex(/^#[0-9a-f]{6}$/i)))),
  weight: z.optional(z.nullable(z.number().check(z.positive()))),
  opacity: z.optional(z.nullable(z.number().check(z.gte(0), z.lte(1)))),
  closeUpOnly: z.optional(z.nullable(z.boolean())),
  source: z.nullable(z.int().check(z.nonnegative())),
  note: z.nullable(z.string()),
}

/** {@link PairBorder}. */
export const pairBorderSchema: z.ZodMiniType<PairBorder> = z.strictObject({
  ...borderDressFields,
  between: z.tuple([z.string().check(z.minLength(1)), z.string().check(z.minLength(1))]),
  type: borderFactSchema,
})

/**
 * A border dressed by naming a run of anchors — that stretch and nothing else, whatever it separates.
 *
 * This is "I selected a line and gave it a style". **A run beats a pair, a pair beats the derived rule.**
 * It stores indices, so it cannot drift: move anchor 51 and the dressed stretch moves with it, because it
 * *is* anchor 51.
 */
export interface RunBorder extends BorderDress {
  /** Indices into the same year's `anchors`, in order. Two make a segment. */
  run: number[]
}

/** {@link RunBorder}. */
export const runBorderSchema: z.ZodMiniType<RunBorder> = z.strictObject({
  ...borderDressFields,
  run: z.array(anchorIndex).check(z.minLength(2)),
})

/** `<year>/borders.json` — how the year's limits are dressed. Never their geometry. */
export interface YearBorders {
  /** Format version. */
  version: number
  /** The year. */
  year: number
  /** Dressed by pair of territories. */
  pairs: PairBorder[]
  /** Dressed by run of anchors, which wins over a pair. */
  runs: RunBorder[]
}

/** {@link YearBorders}. */
export const yearBordersSchema: z.ZodMiniType<YearBorders> = z.strictObject({
  version: z.int().check(z.gte(1)),
  year,
  pairs: z.array(pairBorderSchema),
  runs: z.array(runBorderSchema),
})

/** One authored year, its three files read together. */
export interface AuthoredYear {
  /** The year all three files agree on. */
  year: number
  /** Who existed. */
  registry: YearRegistry
  /** What they held. */
  territories: YearTerritories
  /** How their limits are dressed. */
  borders: YearBorders
}

/** The format version these schemas write and accept. */
export const YEAR_FORMAT_VERSION = 1
