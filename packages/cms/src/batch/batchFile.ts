/**
 * The file `pnpm cms:batch` reads (the dev, 2026-11-28: « des scripts de remplacement qui font tout en une seule fois
 * … le parfait équivalent de ce que tu peux faire avec le MCP »): one JSON object, `{ "operations": [...] }`, each
 * operation one gesture the MCP offered — find, create, update, put in the bin — on one of the ten collections it
 * reached, and on the events (opened on 2026-12-10, for the historian to enter an event with its actors and its
 * sources). Read here, checked one by one: an operation that cannot be read is refused alone, the others run.
 *
 * An operation may name itself (`ref`), and a later one cite the id it got as `{ "$ref": "<name>" }` anywhere in its
 * data, its filter or its id — so a place, its name of the time and its sheet go in one file, one run.
 */

import { sourcePathFault } from './sourceAddress'

/** The collections the MCP reached, then the events: the only ones a file may name. */
export const BATCH_COLLECTIONS = [
  'sources',
  'places',
  'place-periods',
  'period-names',
  'territories',
  'people',
  'titles',
  'hierarchy-links',
  'authority-elements',
  'confessions',
  'importance-reasons',
  'events',
] as const

/** One of {@link BATCH_COLLECTIONS}. */
export type BatchCollection = (typeof BATCH_COLLECTIONS)[number]

/**
 * The collections whose records an operation may put in the bin — as over MCP (CMS-508): a register (a person, a
 * territory, a confession, a reason) never goes there by a model's gesture; the dev's decision on it is pending
 * (`files/plans/historian/autonomy-and-1200.md` § 7 d).
 */
export const TRASHABLE: ReadonlySet<BatchCollection> = new Set([
  'sources',
  'places',
  'place-periods',
  'period-names',
  'titles',
  'hierarchy-links',
  'authority-elements',
])

/** The id an earlier operation got, cited by its `ref`. */
export interface BatchRef {
  /** The `ref` of the operation whose id is cited. */
  readonly $ref: string
}

/** A record's id, written or cited. */
export type BatchId = number | BatchRef

/** A Payload filter, as the MCP's find took it: `{ "wikidata": { "equals": "Q90" } }`. */
export type BatchWhere = Readonly<Record<string, unknown>>

/** What every operation says. */
interface BatchOpBase {
  /** The collection it acts on. */
  readonly collection: BatchCollection
  /** Its name, for a later operation to cite the id it gets. */
  readonly ref?: string
  /** The language its localised fields are read and written in — `fr` unless said. */
  readonly locale?: 'fr' | 'en'
}

/** Read records. */
export interface FindOp extends BatchOpBase {
  /** What it is. */
  readonly op: 'find'
  /** The filter — every record of the collection when absent. */
  readonly where?: BatchWhere
  /** How many records at most — 10 unless said, as Payload. */
  readonly limit?: number
  /** Which page of them. */
  readonly page?: number
  /** The field to sort by, `-` before it for descending. */
  readonly sort?: string
  /** How deep relations are filled — 0 unless said: ids only. */
  readonly depth?: number
  /** Whether the bin is read too — reading only, as over MCP. */
  readonly trash?: boolean
}

/** Create a record, unless it is found first. */
export interface CreateOp extends BatchOpBase {
  /** What it is. */
  readonly op: 'create'
  /** The record's fields. */
  readonly data: Readonly<Record<string, unknown>>
  /**
   * How it is looked for before it is created — the collection's own key when absent (`batchMatch.ts`), `false` to
   * create without looking.
   */
  readonly match?: BatchWhere | false
}

/** Change fields of a record. */
export interface UpdateOp extends BatchOpBase {
  /** What it is. */
  readonly op: 'update'
  /** The record. */
  readonly id: BatchId
  /** The fields changed — a list sent replaces the whole list, as over MCP. */
  readonly data: Readonly<Record<string, unknown>>
}

/** Put a record in the bin — never erase it. */
export interface TrashOp extends BatchOpBase {
  /** What it is. */
  readonly op: 'trash'
  /** The record. */
  readonly id: BatchId
}

/** One gesture of the file. */
export type BatchOp = FindOp | CreateOp | UpdateOp | TrashOp

/** An operation of the file as read: the gesture, or why it cannot be. */
export type ReadOp =
  | {
      /** Its rank in the file, from 0. */
      readonly index: number
      /** The gesture. */
      readonly op: BatchOp
    }
  | {
      /** Its rank in the file, from 0. */
      readonly index: number
      /** Why it is refused, in French. */
      readonly refusal: string
      /** Its `ref`, when it had a readable one — so what cites it is refused too, named. */
      readonly ref?: string
    }

/** The four gestures. */
const KINDS = new Set(['find', 'create', 'update', 'trash'])

/**
 * Whether a value is a plain object.
 * @param value - anything
 * @returns `true` for an object that is not an array
 */
function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/**
 * Whether a value is a record's id, written or cited.
 * @param value - anything
 * @returns `true` for a whole positive number or `{ "$ref": "<name>" }`
 */
function isId(value: unknown): value is BatchId {
  if (typeof value === 'number') return Number.isInteger(value) && value > 0
  return isObject(value) && typeof value.$ref === 'string' && Object.keys(value).length === 1
}

/**
 * Whether a value is a whole number at least some minimum, or absent.
 * @param value - anything
 * @param min - the least value
 * @returns `true` when absent or such a number
 */
function wholeOrAbsent(value: unknown, min: number): boolean {
  return (
    value === undefined || (typeof value === 'number' && Number.isInteger(value) && value >= min)
  )
}

/**
 * What is wrong with a reading's options.
 * @param raw - the operation as written
 * @returns the refusal, or `null` when it reads
 */
function findFault(raw: Record<string, unknown>): string | null {
  if (raw.where !== undefined && !isObject(raw.where)) return '`where` doit être un objet'
  if (!wholeOrAbsent(raw.limit, 1) || !wholeOrAbsent(raw.page, 1))
    return '`limit` et `page` sont des entiers ≥ 1'
  if (!wholeOrAbsent(raw.depth, 0)) return '`depth` est un entier ≥ 0'
  if (raw.sort !== undefined && typeof raw.sort !== 'string') return '`sort` est un texte'
  if (raw.trash !== undefined && typeof raw.trash !== 'boolean') return '`trash` est vrai ou faux'
  return null
}

/**
 * What is wrong with a creation's data and key.
 * @param raw - the operation as written
 * @returns the refusal, or `null` when it reads
 */
function createFault(raw: Record<string, unknown>): string | null {
  if (!isObject(raw.data)) return '`data` manque ou n’est pas un objet'
  if (raw.match !== undefined && raw.match !== false && !isObject(raw.match))
    return '`match` est un filtre ou `false`'
  return null
}

/**
 * What is wrong with an update's or a putting in the bin's id, data and collection.
 * @param raw - the operation as written
 * @param op - `update` or `trash`
 * @param collection - its collection
 * @returns the refusal, or `null` when it reads
 */
function writeFault(raw: Record<string, unknown>, op: string, collection: string): string | null {
  if (!isId(raw.id)) return '`id` manque : un entier, ou { "$ref": "<nom>" }'
  if (op === 'update') return isObject(raw.data) ? null : '`data` manque ou n’est pas un objet'
  if (TRASHABLE.has(collection as BatchCollection)) return null
  return `${collection} ne se met pas à la corbeille par script, comme par MCP : un doublon se fusionne (pnpm cms:merge), le reste se fait dans l’admin`
}

/**
 * What is wrong with what every operation says: its name and its language.
 * @param raw - the operation as written
 * @returns the refusal, or `null` when it reads
 */
function commonFault(raw: Record<string, unknown>): string | null {
  const { ref, locale } = raw
  if (ref !== undefined && (typeof ref !== 'string' || ref.length === 0))
    return '`ref` est un nom non vide'
  if (locale !== undefined && locale !== 'fr' && locale !== 'en') return '`locale` est fr ou en'
  return null
}

/**
 * What is wrong with one operation, or nothing.
 * @param raw - the operation as written
 * @returns the refusal, or `null` when it reads
 */
function operationFault(raw: Record<string, unknown>): string | null {
  const { op, collection } = raw
  if (typeof op !== 'string' || !KINDS.has(op))
    return '`op` doit être find, create, update ou trash'
  if (
    typeof collection !== 'string' ||
    !(BATCH_COLLECTIONS as readonly string[]).includes(collection)
  )
    return `\`collection\` doit être l’une de : ${BATCH_COLLECTIONS.join(', ')}`
  const common = commonFault(raw) ?? sourcePathFault(raw)
  if (common !== null) return common
  if (op === 'find') return findFault(raw)
  if (op === 'create') return createFault(raw)
  return writeFault(raw, op, collection)
}

/**
 * Read the file: each operation is a gesture or a refusal, in the file's order. Refused whole only when nothing in it
 * can be read — not an object with a list of operations, or a name given twice, which would make a citation ambiguous.
 * @param text - the file's content
 * @returns the operations as read
 * @throws {Error} when the file is not JSON, has no list `operations`, or gives one `ref` to two operations
 */
export function readBatchFile(text: string): ReadOp[] {
  let parsed: unknown
  try {
    parsed = JSON.parse(text)
  } catch (error: unknown) {
    throw new Error(
      `le fichier n’est pas du JSON : ${error instanceof Error ? error.message : String(error)}`
    )
  }
  if (!isObject(parsed) || !Array.isArray(parsed.operations))
    throw new Error('le fichier doit être un objet { "operations": [ … ] }')
  const named = new Set<string>()
  return parsed.operations.map((raw: unknown, index): ReadOp => {
    if (!isObject(raw)) return { index, refusal: 'une opération est un objet' }
    const ref = typeof raw.ref === 'string' && raw.ref.length > 0 ? raw.ref : undefined
    if (ref !== undefined) {
      if (named.has(ref)) throw new Error(`le nom « ${ref} » est donné à deux opérations`)
      named.add(ref)
    }
    const fault = operationFault(raw)
    if (fault !== null) return { index, refusal: fault, ...(ref === undefined ? {} : { ref }) }
    return { index, op: raw as unknown as BatchOp }
  })
}
