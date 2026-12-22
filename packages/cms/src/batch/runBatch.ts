import { matchOf } from './batchMatch'
import { progressLine } from './batchProgress'
import { resolveRefs } from './batchRefs'
import { unknownPaths } from './unknownFields'

import type {
  BatchCollection,
  BatchOp,
  BatchWhere,
  CreateOp,
  FindOp,
  ReadOp,
  TrashOp,
  UpdateOp,
} from './batchFile'
import type { Field } from 'payload'

/**
 * The run of a batch file (`pnpm cms:batch`, the dev's order of 2026-11-28): every operation in the file's order, one
 * at a time — in series, so two creations of one file never pass the same duplicate check together (`known-issues/
 * cms.md`: the check and the write are not one step) — each said as it ends, a refusal said and the run going on.
 *
 * Through a port shaped as Payload's Local API, so every collection's hooks and checks hold as they did over MCP — a
 * sheet's check before saving, a cited record refused in the bin, a duplicate claim refused.
 */

/** The base, reduced to what a run reads and calls — Payload's Local API in the command, the same on a test base. */
export interface BatchBase {
  /**
   * A collection's fields, as the built configuration gives them — what a record's data is checked against.
   * @param collection - the collection
   * @returns its fields
   */
  fields: (collection: BatchCollection) => readonly Field[]
  /**
   * Read records.
   * @param args - the collection, the filter and the reading's options
   * @returns the records and how many match in all
   */
  find: (args: {
    collection: BatchCollection
    where?: BatchWhere | undefined
    limit?: number | undefined
    page?: number | undefined
    sort?: string | undefined
    depth: number
    trash?: boolean | undefined
    locale: 'fr' | 'en'
  }) => Promise<{ docs: readonly unknown[]; totalDocs: number }>
  /**
   * Create a record.
   * @param args - the collection, the fields, the language
   * @returns the record created
   */
  create: (args: {
    collection: BatchCollection
    data: Record<string, unknown>
    locale: 'fr' | 'en'
  }) => Promise<{ id: number | string }>
  /**
   * Change a record, by its id.
   * @param args - the collection, the id, the fields, the language
   * @returns the record changed
   */
  update: (args: {
    collection: BatchCollection
    id: number
    data: Record<string, unknown>
    locale: 'fr' | 'en'
  }) => Promise<{ id: number | string }>
}

/** What came of one operation. */
export interface BatchResult {
  /** Its rank in the file, from 0. */
  readonly index: number
  /** The gesture, when it could be read. */
  readonly op?: BatchOp['op']
  /** Its collection, when it could be read. */
  readonly collection?: BatchCollection
  /** Its name, when it had one. */
  readonly ref?: string
  /** What came of it. */
  readonly status: 'created' | 'found' | 'updated' | 'trashed' | 'read' | 'refused'
  /** The record's id — created, found, changed or put in the bin. */
  readonly id?: number
  /** The records read, for a `find`. */
  readonly docs?: readonly unknown[]
  /** How many records match a `find` in all, beyond its page. */
  readonly totalDocs?: number
  /** Why it was refused, in French. */
  readonly reason?: string
  /** How long it took, in milliseconds. */
  readonly ms: number
}

/** What a run needs. */
export interface RunBatchDeps {
  /** The base. */
  base: BatchBase
  /**
   * The clock, in milliseconds since 1970 — the times said and the date a record is put in the bin.
   * @returns now
   */
  now: () => number
  /**
   * Say a line — the console in the command.
   * @param line - what to say
   */
  say: (line: string) => void
  /** The least time between the starts of two operations, in milliseconds — 0 for no wait (`--rythme`). */
  minIntervalMs: number
  /**
   * Wait, so the run keeps its pace and leaves the base to the admin between two writes.
   * @param ms - how long
   * @returns once waited
   */
  sleep: (ms: number) => Promise<void>
}

/** What an operation got, before it is timed. */
type Outcome = Omit<BatchResult, 'index' | 'op' | 'collection' | 'ref' | 'ms'>

/**
 * A refusal of Payload's, in plain words: each field a validation names, or the error's own message.
 * @param error - what the call threw
 * @returns the reason
 */
export function refusalText(error: unknown): string {
  if (!(error instanceof Error)) return String(error)
  const fields = (error as { data?: { errors?: unknown } }).data?.errors
  if (Array.isArray(fields) && fields.length > 0)
    return fields
      .map((each: unknown) => {
        const { path, message } = each as { path?: unknown; message?: unknown }
        return `${String(path)} : ${String(message)}`
      })
      .join(' ; ')
  return error.message
}

/**
 * A record's id as a number — the base's ids are whole numbers.
 * @param id - the id Payload returned
 * @returns the number
 * @throws {Error} on an id that is not a whole number, which no collection of this base gives
 */
function numericId(id: number | string): number {
  const value = typeof id === 'number' ? id : Number(id)
  if (!Number.isInteger(value)) throw new Error(`identifiant inattendu : ${String(id)}`)
  return value
}

/**
 * Why a record's data is refused before anything is written, or nothing — Payload drops an unknown field without a word,
 * so a misspelt one is caught here.
 * @param op - the creation or the update
 * @param base - where the collection's fields are read
 * @returns the refusal, or `null`
 */
function dataFault(op: CreateOp | UpdateOp, base: BatchBase): Outcome | null {
  if ('deletedAt' in op.data)
    return {
      status: 'refused',
      reason: '`deletedAt` ne s’écrit pas : une fiche va à la corbeille par « trash »',
    }
  const unknown = unknownPaths(op.data, base.fields(op.collection))
  if (unknown.length === 0) return null
  return {
    status: 'refused',
    reason: `champ(s) inconnu(s) de ${op.collection} : ${unknown.join(', ')}`,
  }
}

/**
 * Read records.
 * @param op - the reading
 * @param base - the base
 * @returns the records read
 */
async function performFind(op: FindOp, base: BatchBase): Promise<Outcome> {
  const found = await base.find({
    collection: op.collection,
    where: op.where,
    limit: op.limit,
    page: op.page,
    sort: op.sort,
    depth: op.depth ?? 0,
    trash: op.trash,
    locale: op.locale ?? 'fr',
  })
  return { status: 'read', docs: found.docs, totalDocs: found.totalDocs }
}

/**
 * Create a record, unless its key finds it first; the record created is read back (CMS-593).
 * @param op - the creation
 * @param base - the base
 * @returns the record created or found, or the refusal when two answer the search or when the base does not hold the
 * record it announced
 */
async function performCreate(op: CreateOp, base: BatchBase): Promise<Outcome> {
  const locale = op.locale ?? 'fr'
  const match = matchOf(op)
  if (match !== null) {
    const { docs } = await base.find({
      collection: op.collection,
      where: match,
      limit: 2,
      depth: 0,
      locale,
    })
    const ids = docs.map((doc) => numericId((doc as { id: number | string }).id))
    if (ids.length === 1 && ids[0] !== undefined) return { status: 'found', id: ids[0] }
    if (ids.length > 1)
      return {
        status: 'refused',
        reason: `plusieurs fiches répondent à la recherche (n° ${ids.join(', ')}) : rien de créé`,
      }
  }
  const created = await base.create({ collection: op.collection, data: { ...op.data }, locale })
  const id = numericId(created.id)
  if (!(await isKept(base, op.collection, id, locale)))
    return {
      status: 'refused',
      reason:
        `la base n’a pas gardé la fiche : Payload a rendu le n° ${String(id)}, introuvable à la relecture ` +
        '(CMS-593, base occupée à l’enregistrement) — rien de créé, à relancer',
    }
  return { status: 'created', id }
}

/**
 * Whether a record the base announced created is there. **Payload 3.92 can announce one its COMMIT gave back**
 * (CMS-593): a failed COMMIT is swallowed (`@payloadcms/drizzle`, `commitTransaction` → `beginTransaction`'s `.catch`),
 * `create` returns the id the rollback freed, and SQLite hands it to the next record — four sheets of the year 1000
 * « created » under n° 39097 on 2026-12-09, thirteen of 1400 on 2026-11-28. Read back at once, before anything else
 * can take the id; the bin is searched too, a record created there being still a record.
 * @param base - the base
 * @param collection - the record's collection
 * @param id - the id the base announced
 * @param locale - the language of the creation
 * @returns true when a record of that id is in the base
 */
async function isKept(
  base: BatchBase,
  collection: BatchCollection,
  id: number,
  locale: 'fr' | 'en'
): Promise<boolean> {
  const { totalDocs } = await base.find({
    collection,
    where: { id: { equals: id } },
    limit: 1,
    depth: 0,
    trash: true,
    locale,
  })
  return totalDocs === 1
}

/**
 * Change a record, or put it in the bin as the admin does: its date written, never erased (CMS-508).
 * @param op - the update or the putting in the bin, its id resolved
 * @param deps - the base and the clock
 * @returns the record changed
 */
async function performWrite(op: UpdateOp | TrashOp, deps: RunBatchDeps): Promise<Outcome> {
  // The caller resolves the citations (`outcomeOf`); one left is a defect, refused by the catch there
  if (typeof op.id !== 'number')
    throw new Error(`citation non remplacée : ${JSON.stringify(op.id)}`)
  const { id } = op
  const data =
    op.op === 'trash' ? { deletedAt: new Date(deps.now()).toISOString() } : { ...op.data }
  await deps.base.update({ collection: op.collection, id, data, locale: op.locale ?? 'fr' })
  return { status: op.op === 'trash' ? 'trashed' : 'updated', id }
}

/**
 * One operation, run.
 * @param op - the operation, its citations already replaced by the caller
 * @param deps - the base and the clock
 * @returns what came of it
 */
async function perform(op: BatchOp, deps: RunBatchDeps): Promise<Outcome> {
  if (op.op === 'find') return performFind(op, deps.base)
  if (op.op !== 'trash') {
    const fault = dataFault(op, deps.base)
    if (fault !== null) return fault
  }
  return op.op === 'create' ? performCreate(op, deps.base) : performWrite(op, deps)
}

/** What a line says of each outcome. */
const OUTCOME_WORDS: Record<Outcome['status'], (outcome: Outcome) => string> = {
  created: (outcome) => `créé n° ${String(outcome.id)}`,
  found: (outcome) => `déjà là, n° ${String(outcome.id)}`,
  updated: (outcome) => `modifié n° ${String(outcome.id)}`,
  trashed: (outcome) => `à la corbeille n° ${String(outcome.id)}`,
  read: (outcome) =>
    `${String(outcome.docs?.length ?? 0)} lu(s) sur ${String(outcome.totalDocs ?? 0)}`,
  refused: (outcome) => `REFUSÉ : ${outcome.reason ?? ''}`,
}

/** The names of a run: the ids got, and the refusals of those refused. */
interface Book {
  /** The ids got so far, by name. */
  readonly ids: Map<string, number>
  /** The refusals so far, by name. */
  readonly refused: Map<string, string>
}

/**
 * One operation as read: its refusal, or what came of running it.
 * @param read - the operation as read
 * @param book - the names so far
 * @param deps - the base and the clock
 * @returns what came of it
 */
async function outcomeOf(read: ReadOp, book: Book, deps: RunBatchDeps): Promise<Outcome> {
  if ('refusal' in read) return { status: 'refused', reason: read.refusal }
  try {
    return await perform(resolveRefs(read.op, book), deps)
  } catch (error: unknown) {
    // Said in the line and kept in the result; the next operation runs (the dev's brief, 2026-11-28)
    return { status: 'refused', reason: refusalText(error) }
  }
}

/**
 * Keep what a named operation got, for the operations that cite it.
 * @param book - the names so far
 * @param ref - its name, if it has one
 * @param outcome - what came of it
 */
function remember(book: Book, ref: string | undefined, outcome: Outcome): void {
  if (ref === undefined) return
  if (outcome.id !== undefined) book.ids.set(ref, outcome.id)
  else if (outcome.status === 'refused') book.refused.set(ref, outcome.reason ?? '')
}

/**
 * What a line names an operation: its gesture, its collection, its name.
 * @param read - the operation as read
 * @returns « create places « liege » », or « illisible »
 */
function whatOf(read: ReadOp): string {
  if (!('op' in read)) return 'illisible'
  const { op, collection, ref } = read.op
  return `${op} ${collection}${ref === undefined ? '' : ` « ${ref} »`}`
}

/**
 * Wait, if the last operation started less than the pace allows.
 * @param deps - the clock, the pace and the wait
 * @param previous - when the last operation started, `null` before the first
 * @returns once waited
 */
async function keepPace(deps: RunBatchDeps, previous: number | null): Promise<void> {
  if (previous === null) return
  const wait = deps.minIntervalMs - (deps.now() - previous)
  if (wait > 0) await deps.sleep(wait)
}

/**
 * Run every operation of a file, in its order, one at a time.
 * @param ops - the file's operations, as read (`readBatchFile`)
 * @param deps - the base, the clock, where to say each line, the pace
 * @returns what came of each, in the file's order
 */
export async function runBatch(ops: readonly ReadOp[], deps: RunBatchDeps): Promise<BatchResult[]> {
  const book: Book = { ids: new Map(), refused: new Map() }
  const results: BatchResult[] = []
  const started = deps.now()
  let previous: number | null = null
  for (const read of ops) {
    await keepPace(deps, previous)
    const begun = deps.now()
    previous = begun
    const outcome = await outcomeOf(read, book, deps)
    const ref = 'op' in read ? read.op.ref : read.ref
    remember(book, ref, outcome)
    const ended = deps.now()
    results.push({
      index: read.index,
      ...('op' in read ? { op: read.op.op, collection: read.op.collection } : {}),
      ...(ref === undefined ? {} : { ref }),
      ...outcome,
      ms: ended - begun,
    })
    deps.say(
      progressLine({
        rank: results.length,
        total: ops.length,
        what: whatOf(read),
        outcome: OUTCOME_WORDS[outcome.status](outcome),
        ms: ended - begun,
        elapsedMs: ended - started,
      })
    )
  }
  return results
}
