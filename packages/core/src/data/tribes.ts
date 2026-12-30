import type { DerivedBorder } from './derivedBorders'
import type { HomageLevels } from './homageLevels'
import type { TerritoryStyle, YearTerritory } from './yearFormat'

/**
 * A **tribe** is a people not yet sovereign — the Prussians, the Cumans, the Obotrites — and it is drawn as
 * one: **no fill and no border, its colour full at the heart of its ground and vanishing toward its limit**
 * (`tribeFeather`, ATLAS-258, the dev's option A of 2026-10-18: a people's limit is vague). It replaced the
 * dashed outline of 2026-10-15, which he judged *« ça fonctionne pas. C'est pas beau »*; the colour is still
 * the one a fill would have had (*« la couleur de remplissage sera plutôt la couleur des traits en
 * pointillés »*).
 *
 * **Read off the style its author chose on the map, else off the rank** (CARTO-841): the rank, a free text of the
 * registry, says what a territory is and gives six of its values a style by default ({@link defaultStyleOf}); the style alone
 * changes how it is drawn ({@link styleOf}, {@link tribeStyleOf}).
 *
 * **Its fading colour is its limit, except against a state**: a derived border between two tribes, or between
 * a tribe and the sea or unclaimed ground, is not drawn — a hard line along a limit drawn as vague would
 * contradict it. A border between a tribe and a territory that is not one **is** drawn — as that territory's
 * **frontier**, the one dark stroke it shows against ground no state holds, never as a border between two
 * states, whatever hand the pair would get (the dev, 2026-10-18: the state's border stays a solid line where a
 * tribe touches it, but *« on ne peut pas considérer une tribu comme un état »*). {@link asSeenAcrossTribes}.
 */

/**
 * The rank of a **tribe** — a small people, the Baltic ones (the dev, 2026-11-15, CARTO-447): drawn with a bare margin
 * along its limit, half its colour further in, full at its heart (`TRIBE_MARGIN_FEATHER`). Until that day it was the
 * band every tribe wore, which is the confederation's now.
 */
export const TRIBE_RANK = 'tribe'

/**
 * The rank of a **confederation of tribes** — several tribes, the great groups of Central Asia (the dev, 2026-11-15,
 * CARTO-447): a bare rim along its limit (since 2026-12-29), then half its colour, an undulating band, full
 * deeper (`TRIBE_FEATHER`) — the look every tribe
 * had before.
 */
export const CONFEDERATION_RANK = 'confederation'

/**
 * The rank of a tribe drawn the other way round — **outlined** (the dev, 2026-11-13, CARTO-439: *« l'inverse de
 * tribu »*): its colour full along its limit, half further in, nothing at its heart (`TRIBE_OUTLINED_FEATHER`). A tribe
 * in every other respect: no fill, no border against another tribe.
 */
export const TRIBE_OUTLINED_RANK = 'tribe_outlined'

/**
 * The rank of a **distant country** — a state whose history the atlas does not tell, too far, with no direct dealings
 * with Europe: India, sub-Saharan Africa (the dev, 2026-11-15, CARTO-447). Drawn as an outlined tribe, its bands a little
 * wider (`TRIBE_DISTANT_FEATHER`); like a people, no fill and no border against another drawn so.
 */
export const DISTANT_RANK = 'distant'

/**
 * The rank of a **people known by its name alone** — the Sami, the Kvens (the dev, 2026-11-20, CARTO-487): a tribe in
 * every respect — no fill, no border against another people — whose colour is « none » (`yearFormat.NO_COLOUR`), so
 * nothing is drawn of it but its name. The Cartographer's form sets that colour when the rank is chosen.
 */
export const PEOPLE_RANK = 'people'

/**
 * The rank of **tribe 4** — for now a people of the first centuries, whose ground is known by a few authors and no
 * limit (the dev, 2026-12-27, CARTO-808): tribe 2's margin, wider and rounder
 * (`TRIBE_WIDE_FEATHER`). A tribe in every other respect: no fill, no border against another people.
 */
export const TRIBE_4_RANK = 'tribe_4'

/**
 * The length tribe 4's heart of colour is rounded over, km (`geo/roundedDistance`) — the dev, 2026-12-27:
 * *« beaucoup plus ronde »*.
 */
export const TRIBE_4_ROUND_KM = 40

/**
 * How a people's limit is drawn, by its style: `band` for a confederation, `outlined` for an outlined tribe, `margin` for
 * a tribe, `distant` for a distant country (CARTO-447), `wide` for tribe 4.
 */
export type TribeStyle = 'band' | 'outlined' | 'margin' | 'distant' | 'wide'

/** A style a people is marked with across the worker — every one but the confederation's band, which is the default. */
export type MarkedTribeStyle = Exclude<TribeStyle, 'band'>

/** Each people's rank and the style it is drawn in by default — the one table both applications read. */
const STYLE_OF_RANK: Readonly<Record<string, TerritoryStyle>> = {
  [CONFEDERATION_RANK]: 'band',
  [TRIBE_OUTLINED_RANK]: 'outlined',
  [TRIBE_RANK]: 'margin',
  [DISTANT_RANK]: 'distant',
  [TRIBE_4_RANK]: 'wide',
  [PEOPLE_RANK]: 'name',
}

/**
 * The style a rank gives by default — what « Automatique » draws.
 * @param rank - the rank, or `null` for none
 * @returns the style: `filled` for every rank that is no people's nor a distant country's
 */
export function defaultStyleOf(rank: string | null): TerritoryStyle {
  // A rank is free text: read the table's own keys only, never a name it inherits (`constructor`).
  return rank !== null && Object.hasOwn(STYLE_OF_RANK, rank)
    ? (STYLE_OF_RANK[rank] ?? 'filled')
    : 'filled'
}

/**
 * The style a territory is drawn in: its author's choice on the map, else its rank's (CARTO-841).
 * @param territory - the territory, its rank and its style
 * @returns the style
 */
export function styleOf(territory: Pick<YearTerritory, 'rank' | 'style'>): TerritoryStyle {
  return territory.style ?? defaultStyleOf(territory.rank)
}

/**
 * Whether a territory is a **people** — a confederation, a tribe, an outlined tribe, tribe 4 or a people known by its
 * name alone: no fill, **no border against another
 * people**, its name inverted. A distant country is not one: it keeps its borders (the dev, 2026-11-15, CARTO-447).
 * @param territory - the territory, its rank and its style
 * @returns `true` when it is drawn as one of the five
 */
export function isTribe(territory: Pick<YearTerritory, 'rank' | 'style'>): boolean {
  const style = tribeStyleOf(territory)
  // The peoples' four styles by name — a people known by its name alone wears the tribe's — never « every style but
  // the distant country's »: a style added later is no people
  // until it is said to be one (review ARCH-002).
  return style === 'band' || style === 'outlined' || style === 'margin' || style === 'wide'
}

/**
 * Whether a territory is **drawn with no fill**, by a band at its limit — a people, or a distant country (CARTO-447).
 * @param territory - the territory, its rank and its style
 * @returns `true` when it is drawn as a people or a distant country
 */
export function isUnfilled(territory: Pick<YearTerritory, 'rank' | 'style'>): boolean {
  return tribeStyleOf(territory) !== null
}

/**
 * The ids of every distant country of a registry (CARTO-447) — whose names the atlas writes faint.
 * @param territories - the registry's territories
 * @returns their ids
 */
export function distantIds(
  territories: readonly Pick<YearTerritory, 'id' | 'rank' | 'style'>[]
): Set<string> {
  return new Set(
    territories
      .filter((territory) => tribeStyleOf(territory) === 'distant')
      .map((territory) => territory.id)
  )
}

/**
 * The ids of every territory of a registry drawn with no fill — the peoples and the distant countries.
 * @param territories - the registry's territories
 * @returns their ids
 */
export function unfilledIds(
  territories: readonly Pick<YearTerritory, 'id' | 'rank' | 'style'>[]
): Set<string> {
  return new Set(territories.filter(isUnfilled).map((territory) => territory.id))
}

/**
 * How a people's limit is drawn.
 * @param territory - the territory, its rank and its style
 * @returns its style, or `null` for a territory that is no people
 */
export function tribeStyleOf(territory: Pick<YearTerritory, 'rank' | 'style'>): TribeStyle | null {
  const style = styleOf(territory)
  if (style === 'filled') return null
  // A tribe's margin, were a people known by its name given a colour; it has none.
  return style === 'name' ? 'margin' : style
}

/**
 * The ids of every tribe of a registry.
 * @param territories - the registry's territories
 * @returns the ids of those that are tribes
 */
export function tribeIds(
  territories: readonly Pick<YearTerritory, 'id' | 'rank' | 'style'>[]
): Set<string> {
  return new Set(territories.filter(isTribe).map((territory) => territory.id))
}

/**
 * The display level a people is drawn as a people from (ATLAS-828, the dev, 2026-12-29: from afar the tribes of Moscow
 * stood apart from it, as if they were independent). Before it, a people that owes homage is a vassal like any other —
 * full of the colour of the suzerain it is folded into, no margin, no line of its own. Under a people it is one ground
 * with it from afar (`pipeline/peopleStages`).
 * @param id - the territory
 * @param unfilled - the ids of the year's territories drawn with no fill ({@link unfilledIds})
 * @param homage - the year's homage read as levels
 * @returns the first level whose colour-bearer is drawn with no fill: `0` for a people that owes nobody, whose sovereign
 *   is one, or that is a tributary, never folded (`data/tributary`), and for a territory drawn with a fill
 */
export function peopleShownFrom(
  id: string,
  unfilled: ReadonlySet<string>,
  homage: Pick<HomageLevels, 'chainOf' | 'ancestorAt'>
): number {
  if (!unfilled.has(id)) return 0
  // At its own depth the bearer is itself, a people: one level of the chain always answers.
  return homage.chainOf(id).findIndex((_, level) => unfilled.has(homage.ancestorAt(id, level)))
}

/**
 * Whether a derived border is a tribe's edge alone — tribes on every side it has, so no state's border runs
 * there and nothing is drawn: two tribes side by side, or a tribe against the sea or unclaimed ground.
 * @param border - the border, who it separates at least
 * @param tribes - the ids of the year's tribes
 * @returns `true` when one of the territories it separates is a tribe and none is anything else
 */
export function isTribeEdge(
  border: Pick<DerivedBorder, 'between'>,
  tribes: ReadonlySet<string>
): boolean {
  return border.between.length > 0 && border.between.every((id) => tribes.has(id))
}

/**
 * A border as both applications draw it once tribes are read: across a tribe, a state shows its frontier.
 *
 * A border with a tribe on one side and a state on the other is read as a frontier against unclaimed ground
 * — one dark stroke, at every zoom — and an authored hand on it is set aside: a tribe is not a state, so no
 * hand meant for a limit between two states applies there. Any other border comes back as it was. Tribes on
 * every side ({@link isTribeEdge}) are the caller's to drop before.
 * @param border - the derived border, who it separates, its relation and any authored hand
 * @param tribes - the ids of the year's tribes
 * @returns the border unchanged, or read as a frontier against unclaimed ground
 */
export function asSeenAcrossTribes<T extends Pick<DerivedBorder, 'between' | 'relation' | 'hand'>>(
  border: T,
  tribes: ReadonlySet<string>
): T {
  if (!border.between.some((id) => tribes.has(id))) return border
  return { ...border, relation: 'unclaimed', hand: null }
}
