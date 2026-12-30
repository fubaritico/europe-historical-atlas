import { homageLimit, vassalsOf } from '@europe-historical-atlas/core/data/paintOrder'
import { TERRITORY_RANKS } from '@europe-historical-atlas/core/data/ranks'
import { isNameShown } from '@europe-historical-atlas/core/data/shortName'
import { defaultStyleOf } from '@europe-historical-atlas/core/data/tribes'
import { TRIBUTARY_STATUS } from '@europe-historical-atlas/core/data/tributary'
import { NO_COLOUR, TERRITORY_STYLES } from '@europe-historical-atlas/core/data/yearFormat'
import { proposeTerritoryId } from '@europe-historical-atlas/core/editor/territoryId'

import { formColour, toFileColour } from './territoryColourValue'

import type { TerritoryStyle, YearTerritory } from '@europe-historical-atlas/core/data/yearFormat'
import type { ColorValue } from '@fubaritico/behaviors'

/**
 * What the territory form holds while the author types — strings where the author types, the raw choice
 * where they pick, and nothing decided yet.
 *
 * **Strings for the years, not numbers**, because a half-typed `-` or `98` is a legitimate state of a
 * field and only becomes a year (or an error) when the form is read.
 */
export interface TerritoryDraft {
  /** The French one, as typed. */
  name: string
  /** The French one, as typed: empty when none is given (CARTO-307; `yearFormat`'s `shortName` says what is written then). */
  shortName: string
  /** Its English name, as typed: empty when none is given (CARTO-843). */
  nameEn: string
  /** The English one, as typed (CARTO-840). */
  shortNameEn: string
  /** Whether the short name is written everywhere, even where the full one fits — the box under it. */
  forceShortName: boolean
  /** Whether the atlas writes its name at all — the box « Afficher le nom » (CARTO-599); ticked until the author unticks it. */
  showName: boolean
  /** As typed, or as proposed from the name while {@link TerritoryDraft.idEdited} is false. */
  id: string
  /** Whether the author has written the id themselves — from then on the name no longer proposes one. */
  idEdited: boolean
  /** A rank — an open vocabulary, offered by {@link rankChoices} — or `null` for none. */
  rank: string | null
  /** One of {@link STATUSES}' values, or `null` for none. */
  status: string | null
  /** As typed: empty, or a whole year. */
  existsFrom: string
  /** As typed: empty, or a whole year. */
  existsTo: string
  /** The id of a territory of the same year, or `null` when it owes nobody. */
  suzerain: string | null
  /** As typed: empty, or a Wikidata id. */
  wikidata: string
  /** The number of the CMS territory it is tied to, as the list holds it (CARTO-450), or `null` for none. */
  cmsId: string | null
  /**
   * The box « Montrer dans l'atlas » as the author left it (CARTO-588): `null` while never touched — the rule decides,
   * by the territory's depth in the homage chain (`core/data/atlasDisplay`) — `true` or `false` once ticked or unticked.
   */
  showInAtlas: boolean | null
  /** How the map draws it (CARTO-841), or `null` for « Automatique »: its rank's style. */
  style: TerritoryStyle | null
  /**
   * As picked, `null` for "automatic" — *"the palette decides"* (`s02`) — or « no colour » (CARTO-484): nothing is
   * painted, the territory keeps its name.
   *
   * **Held as the picker's HSVA, not as the file's hex**: the design system keeps HSVA as the source of
   * truth because a grey carries no hue in RGB, so a draft round-tripped through hex would jump the hue
   * thumb back to red. The hex is made once, when the form is read.
   */
  colour: ColorValue
}

/** A blank form — what `[+ New territory]` opens. */
export const EMPTY_DRAFT: TerritoryDraft = {
  name: '',
  shortName: '',
  nameEn: '',
  shortNameEn: '',
  forceShortName: false,
  showName: true,
  id: '',
  idEdited: false,
  rank: null,
  status: null,
  existsFrom: '',
  existsTo: '',
  suzerain: null,
  wikidata: '',
  cmsId: null,
  showInAtlas: null,
  style: null,
  colour: null,
}

/** One choice of a list: the value stored in the file, and what the list shows. */
export interface DraftOption {
  /** Written to the file as is. */
  value: string
  /** What the author reads. */
  label: string
}

/**
 * The ranks the form offers — core's one list, which the CMS's register of territories reads too (CARTO-487), as
 * stored in the file. The format's `rank` is an open vocabulary (OHM's `border_type`), so a value outside this list
 * read from a file stays valid; the form simply offers these, and names each in the page's language (`TerritoryForm`'s
 * catalogue).
 */
export const RANKS: readonly string[] = TERRITORY_RANKS

/**
 * Take a rank. **A people known by its name alone has no colour** (the dev, 2026-11-20: the Sami and the Kvens, *"a
 * transparent colour"*): choosing that rank sets the colour to « none » — unless a style chosen draws it
 * otherwise (CARTO-841) —; the author may still change it afterwards.
 * @param draft - the form as it was
 * @param rank - the rank chosen, `null` for none
 * @returns the draft with the rank, and no colour when it is then drawn by its name alone
 */
export function withRank(draft: TerritoryDraft, rank: string | null): TerritoryDraft {
  const drawn = draft.style ?? defaultStyleOf(rank)
  return drawn === 'name' ? { ...draft, rank, colour: NO_COLOUR } : { ...draft, rank }
}

/**
 * Take a style. **A people known by its name alone has no colour**, as when its rank is chosen ({@link withRank}).
 * @param draft - the form as it was
 * @param chosen - the style chosen, `null` for « Automatique »
 * @returns the draft with the style; a value that is no style reads as « Automatique »
 */
export function withStyle(draft: TerritoryDraft, chosen: string | null): TerritoryDraft {
  const style = TERRITORY_STYLES.find((each) => each === chosen) ?? null
  return style === 'name' ? { ...draft, style, colour: NO_COLOUR } : { ...draft, style }
}

/** The standings the form offers — `design/03`'s list, stored as OHM writes its `place` values. */
export const STATUSES: readonly string[] = [
  'country',
  'personal_union',
  'condominium',
  TRIBUTARY_STATUS,
]

/**
 * Take a new name, and propose an id from it while the author has not written one.
 * @param draft - the form as it was
 * @param name - the name as now typed
 * @param taken - the ids already in the year, which a proposal steps past
 * @returns the form with the name, and the proposal unless the id is the author's
 */
export function withName(
  draft: TerritoryDraft,
  name: string,
  taken: Iterable<string>
): TerritoryDraft {
  return draft.idEdited
    ? { ...draft, name }
    : { ...draft, name, id: proposeTerritoryId(name, taken) }
}

/**
 * Take an id the author typed. Emptying the field hands it back to the name's proposals, so a cleared id
 * is not left blank for ever by a single keystroke.
 * @param draft - the form as it was
 * @param id - the id as now typed
 * @returns the form with the id
 */
export function withId(draft: TerritoryDraft, id: string): TerritoryDraft {
  return { ...draft, id, idEdited: id !== '' }
}

/** The fields a reading can refuse. */
export type DraftField = 'name' | 'id' | 'existsFrom' | 'existsTo'

/** What reading the form gives: the territory to create, or what to say beside which field. */
export type DraftReading =
  | { ok: true; territory: YearTerritory }
  | { ok: false; errors: Partial<Record<DraftField, DraftError>> }

/**
 * Why a field is refused — a key of `TerritoryForm`'s catalogue, which words it in the page's language. The
 * reading stays out of React and out of any language.
 */
export type DraftError = 'nameMissing' | 'idMissing' | 'idTaken' | 'notAYear'

/**
 * `''` → `null`; a whole number, negative for before the era → that number; anything else → `undefined`.
 * @param text - the year as typed
 * @returns the year, `null` when the field is empty, `undefined` when it is not a whole number
 */
function readYear(text: string): number | null | undefined {
  const trimmed = text.trim()
  if (trimmed === '') return null
  return /^-?\d+$/.test(trimmed) ? Number(trimmed) : undefined
}

/**
 * The names the form gives the territory beside its French one — the English, a short one a language —, trimmed, and whether
 * the short one is forced: each **absent rather than empty or false** when not given, optional fields of the format, so a territory without them is written as a year saved before
 * they were (CARTO-307; the box, the dev, 2026-10-29). **A name hidden keeps its forced short name** (CARTO-599): the
 * box is greyed, not cleared, so ticking « Afficher le nom » again finds it as it was left.
 * @param draft - the form
 * @returns `{ shortName, nameEn, shortNameEn, forceShortName, showName }`, each only when given — `showName` only when unticked
 */
function otherNamesOf(
  draft: TerritoryDraft
): Pick<YearTerritory, 'shortName' | 'nameEn' | 'shortNameEn' | 'forceShortName' | 'showName'> {
  const shortName = draft.shortName.trim()
  const nameEn = draft.nameEn.trim()
  const shortNameEn = draft.shortNameEn.trim()
  return {
    ...(shortName === '' ? {} : { shortName }),
    ...(nameEn === '' ? {} : { nameEn }),
    ...(shortNameEn === '' ? {} : { shortNameEn }),
    ...(draft.forceShortName ? { forceShortName: true as const } : {}),
    ...(draft.showName ? {} : { showName: false }),
  }
}

/**
 * Read the form into a territory, or say what stops it.
 *
 * **Only what would break the file is refused** — an empty name or id, an id the year already holds, a
 * year that is not a number. Everything else is the author's to decide, `s00`'s rule: an end before the
 * beginning is odd and not refused, a Wikidata id is not checked for shape. A colour cannot be refused:
 * the picker only ever produces one.
 * @param draft - the form
 * @param taken - the ids already in the year
 * @returns the territory, or the errors by field
 */
export function readDraft(draft: TerritoryDraft, taken: ReadonlySet<string>): DraftReading {
  const errors: Partial<Record<DraftField, DraftError>> = {}
  const name = draft.name.trim()
  const id = draft.id.trim()
  const existsFrom = readYear(draft.existsFrom)
  const existsTo = readYear(draft.existsTo)

  if (name === '') errors.name = 'nameMissing'
  if (id === '') errors.id = 'idMissing'
  else if (taken.has(id)) errors.id = 'idTaken'
  if (existsFrom === undefined) errors.existsFrom = 'notAYear'
  if (existsTo === undefined) errors.existsTo = 'notAYear'

  if (Object.keys(errors).length > 0 || existsFrom === undefined || existsTo === undefined) {
    return { ok: false, errors }
  }

  return {
    ok: true,
    territory: {
      id,
      name,
      ...otherNamesOf(draft),
      rank: draft.rank,
      status: draft.status,
      suzerain: draft.suzerain,
      existsFrom,
      existsTo,
      colour: toFileColour(draft.colour),
      ...identityOf(draft),
      ...displayOf(draft),
    },
  }
}

/**
 * How the map shows the territory, read from the form: the box « Montrer dans l'atlas » and the style (CARTO-841).
 * **Each absent while it was left to the rule** — the depth of homage, the rank —, so the file reads as one saved
 * before it.
 * @param draft - the form
 * @returns `{ showInAtlas, style }`, each only when the author chose
 */
function displayOf(draft: TerritoryDraft): Pick<YearTerritory, 'showInAtlas' | 'style'> {
  return {
    ...(draft.showInAtlas === null ? {} : { showInAtlas: draft.showInAtlas }),
    ...(draft.style === null ? {} : { style: draft.style }),
  }
}

/**
 * What the territory is recognised by, read from the form: its Wikidata id, and the CMS record it is tied to (CARTO-450).
 * @param draft - the form
 * @returns its `wikidata`, and its `cmsId` when one is chosen
 */
function identityOf(draft: TerritoryDraft): Pick<YearTerritory, 'wikidata' | 'cmsId'> {
  const wikidata = draft.wikidata.trim() === '' ? null : draft.wikidata.trim()
  return draft.cmsId === null ? { wikidata } : { wikidata, cmsId: Number(draft.cmsId) }
}

/**
 * The form filled with a territory of the year — what *[Edit properties…]* opens (`s07`): *"the same form
 * as creation opens, filled with its current values"*. The id is marked as the author's, so the name no
 * longer proposes one: an existing territory's id never changes.
 * @param territory - the territory, as the document holds it
 * @returns the draft
 */
export function draftOf(territory: YearTerritory): TerritoryDraft {
  return {
    name: territory.name,
    // An absent short name is the author's « none », shown as the empty field it was left.
    shortName: territory.shortName ?? '',
    nameEn: territory.nameEn ?? '',
    shortNameEn: territory.shortNameEn ?? '',
    forceShortName: territory.forceShortName === true,
    showName: isNameShown(territory),
    id: territory.id,
    idEdited: true,
    rank: territory.rank,
    status: territory.status,
    existsFrom: territory.existsFrom === null ? '' : String(territory.existsFrom),
    existsTo: territory.existsTo === null ? '' : String(territory.existsTo),
    suzerain: territory.suzerain,
    wikidata: territory.wikidata ?? '',
    cmsId: territory.cmsId === undefined ? null : String(territory.cmsId),
    showInAtlas: territory.showInAtlas ?? null,
    style: territory.style ?? null,
    colour: formColour(territory),
  }
}

/**
 * The ranks the form offers for a year: {@link RANKS}, then **every other rank the year already uses**, in
 * alphabetical order. The rank is an open vocabulary, so a value read from a file — `lordship`, `emirate` —
 * must be choosable for another territory and shown as the current one, never hidden behind "none" (the dev,
 * 2026-10-16: *« qu'est-ce qui empêche les choses ? »*).
 * @param territories - the year's territories
 * @returns the choices, in list order
 */
export function rankChoices(territories: readonly Pick<YearTerritory, 'rank'>[]): string[] {
  const offered = new Set(RANKS)
  const used = [...new Set(territories.map((territory) => territory.rank))]
    .filter((rank): rank is string => rank !== null && rank !== '' && !offered.has(rank))
    .sort((a, b) => a.localeCompare(b))
  return [...RANKS, ...used]
}

/**
 * The territories a territory may owe homage to — every other one of the year, **less itself and its own
 * vassals at any depth**: choosing one of those would close a loop of homage, which the document refuses
 * (`updateTerritory`). Offering it and then refusing it would be a choice the form pretends to give. **Nor
 * one that would seat the territory, or a vassal below it, deeper than `MAX_HOMAGE_DEPTH`**
 * (`homageLimit`), which the document refuses as well (`addTerritory`, `updateTerritory`).
 * @param territories - the year's territories
 * @param editing - the territory being edited, or `null` when creating one
 * @returns the choices, in list order
 */
export function suzerainChoices(
  territories: readonly YearTerritory[],
  editing: string | null
): DraftOption[] {
  const below = editing === null ? new Set<string>() : vassalsOf(territories, editing)
  if (editing !== null) below.add(editing)
  const tooDeep = homageLimit(territories, editing)
  return territories
    .filter((territory) => !below.has(territory.id) && !tooDeep(territory.id))
    .map((territory) => ({ value: territory.id, label: territory.name }))
}
