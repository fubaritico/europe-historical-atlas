/**
 * Pasting a sheet onto a territory of the map (CARTO-345, `s22` « # 3 », `files/plans/cartographer/copy-paste-between-maps.md`):
 * the fields of a copied territory — its name, rank, dates, colour, suzerain… — onto a territory the map already holds, its
 * outline untouched. The author chooses the fields, line by line; the territory's id is never offered.
 *
 * **The suzerain travels by its name**, as a pasted territory's does (the dev, 2026-11-05): the copied sheet names it,
 * and the target map's territory of that name is the one taken. A suzerain the map does not hold is shown and not
 * offered.
 */

import { updateTerritory } from './documentEdits'

import type { CopiedTerritory } from './clipboard'
import type { YearDocument } from '../data/yearDocument'
import type { YearTerritory } from '../data/yearFormat'

/** A sheet to paste: a territory's, with its suzerain's name — a copied territory's, or a sheet copied alone. */
type Sheet = Pick<CopiedTerritory, 'territory' | 'suzerainName'>

/** The fields a sheet's paste offers, in the form's order. The id is never one. */
export const SHEET_FIELDS = [
  'name',
  'shortName',
  'nameEn',
  'shortNameEn',
  'rank',
  'existsFrom',
  'existsTo',
  'wikidata',
  'suzerain',
  'colour',
  'forceShortName',
  'style',
  'status',
  // The other half of what a city's chain finds it by (CARTO-450): a Thuringia pasted keeps its CMS territory
  'cmsId',
] as const

/** One field of {@link SHEET_FIELDS}. */
export type SheetField = (typeof SHEET_FIELDS)[number]

/** The fields of {@link SHEET_FIELDS} the format leaves out when they hold nothing. */
const OPTIONAL_FIELDS = [
  'shortName',
  'nameEn',
  'shortNameEn',
  'forceShortName',
  'style',
  'cmsId',
] as const satisfies readonly SheetField[]

/** One of {@link OPTIONAL_FIELDS}. */
type OptionalField = (typeof OPTIONAL_FIELDS)[number]

/**
 * Whether a field is one the format leaves out when it holds nothing.
 * @param field - the field
 * @returns whether it is
 */
function isOptional(field: SheetField): field is OptionalField {
  return OPTIONAL_FIELDS.some((each) => each === field)
}

/** A field's value as the dialogue shows it — the suzerain by its name. */
export type SheetValue = string | number | boolean | null

/** One field that differs between the two sheets. */
export interface SheetLine {
  /** The field. */
  field: SheetField
  /** Its value on the territory of the map. */
  current: SheetValue
  /** Its value on the copied sheet. */
  copied: SheetValue
  /** Whether it can be pasted — `false` for a suzerain the map does not hold, or the territory itself. */
  offered: boolean
}

/**
 * A field's value on a sheet, the suzerain by its name.
 * @param territory - the sheet
 * @param field - the field
 * @param suzerainName - the suzerain's name, as the sheet's map writes it, or `null`
 * @returns the value
 */
function valueOf(
  territory: YearTerritory,
  field: SheetField,
  suzerainName: string | null
): SheetValue {
  switch (field) {
    case 'suzerain':
      return suzerainName
    case 'forceShortName':
      return territory.forceShortName === true
    default:
      // An optional field of the format left out reads as none
      return territory[field] ?? null
  }
}

/**
 * A territory's suzerain's name in its map.
 * @param doc - the map
 * @param territory - the territory
 * @returns the name, or `null` for a sovereign
 * @throws when the suzerain is not in the map — a map opened is cross-checked, so this is a defect
 */
function suzerainNameIn(doc: YearDocument, territory: YearTerritory): string | null {
  if (territory.suzerain === null) return null
  const found = doc.territories.find((each) => each.id === territory.suzerain)
  if (found === undefined) {
    throw new Error(
      `[Cartographer] the suzerain "${territory.suzerain}" names no territory of the map.`
    )
  }
  return found.name
}

/**
 * The fields that differ between a copied sheet and a territory of the map, in the form's order.
 * @param doc - the map
 * @param copied - the copied territory
 * @param targetId - the territory of the map the sheet would be pasted onto
 * @returns the lines, empty when the two sheets are the same; `null` when the map holds no such territory
 */
export function sheetDifferences(
  doc: YearDocument,
  copied: Sheet,
  targetId: string
): SheetLine[] | null {
  const target = doc.territories.find((territory) => territory.id === targetId)
  if (target === undefined) return null
  const targetSuzerain = suzerainNameIn(doc, target)
  const suzerain =
    copied.suzerainName === null
      ? null
      : doc.territories.find((territory) => territory.name === copied.suzerainName)
  return SHEET_FIELDS.flatMap((field): SheetLine[] => {
    const current = valueOf(target, field, targetSuzerain)
    const value = valueOf(copied.territory, field, copied.suzerainName)
    if (current === value) return []
    // A suzerain the map lacks, or the territory itself, cannot be taken.
    const offered =
      field !== 'suzerain' ||
      copied.suzerainName === null ||
      (suzerain !== undefined && suzerain !== null && suzerain.id !== targetId)
    return [{ field, current, copied: value, offered }]
  })
}

/**
 * Take one field of a copied sheet onto a territory's next sheet — the suzerain found by its name in the map.
 * @param doc - the map
 * @param next - the sheet being built, edited in place
 * @param copied - the copied territory
 * @param field - the field, offered
 * @throws when an offered suzerain is not in the map — `sheetDifferences` offers it only when it is
 */
function takeField(doc: YearDocument, next: YearTerritory, copied: Sheet, field: SheetField): void {
  const source = copied.territory
  if (field === 'suzerain') {
    const name = copied.suzerainName
    const found =
      name === null ? null : doc.territories.find((territory) => territory.name === name)
    if (found === undefined)
      throw new Error(`[Cartographer] the suzerain "${String(name)}" is not in the map.`)
    next.suzerain = found === null ? null : found.id
  } else if (isOptional(field)) {
    takeOptional(next, source, field)
  } else {
    Object.assign(next, { [field]: source[field] })
  }
}

/**
 * Take an optional field of a copied sheet — absent on the copy, absent on the territory: the format's optional fields
 * are exact, so a field is deleted rather than set to `undefined` (CARTO-307, CARTO-450).
 * @param next - the sheet being built, edited in place
 * @param source - the copied territory
 * @param field - the optional field
 */
function takeOptional(next: YearTerritory, source: YearTerritory, field: OptionalField): void {
  if (source[field] !== undefined) {
    Object.assign(next, { [field]: source[field] })
    return
  }
  if (field === 'shortName') delete next.shortName
  else if (field === 'nameEn') delete next.nameEn
  else if (field === 'shortNameEn') delete next.shortNameEn
  else if (field === 'forceShortName') delete next.forceShortName
  else if (field === 'style') delete next.style
  else delete next.cmsId
}

/** Why a sheet was not pasted — nothing was written. */
export type SheetPasteRefusal =
  /** The territory is not in the map: the selection and the map disagree. */
  | 'no-territory'
  /** The name chosen is another territory's in this map. */
  | 'name-taken'
  /** The suzerain chosen would close a loop of homage or seat the territory too deep. */
  | 'homage'

/**
 * Paste the fields chosen of a copied sheet onto a territory of the map, its id and its outline kept.
 * @param doc - the map, edited in place
 * @param copied - the copied territory
 * @param targetId - the territory of the map
 * @param fields - the fields chosen; a field not offered (`sheetDifferences`) is left as it is
 * @returns `true` when it was pasted, or why nothing was
 */
export function pasteSheet(
  doc: YearDocument,
  copied: Sheet,
  targetId: string,
  fields: readonly SheetField[]
): true | SheetPasteRefusal {
  const target = doc.territories.find((territory) => territory.id === targetId)
  if (target === undefined) return 'no-territory'
  const offered = new Set(
    (sheetDifferences(doc, copied, targetId) ?? [])
      .filter((line) => line.offered)
      .map((line) => line.field)
  )
  const next: YearTerritory = { ...target }
  for (const field of fields) if (offered.has(field)) takeField(doc, next, copied, field)
  if (
    next.name !== target.name &&
    doc.territories.some((territory) => territory.name === next.name)
  ) {
    return 'name-taken'
  }
  return updateTerritory(doc, next) ? true : 'homage'
}
