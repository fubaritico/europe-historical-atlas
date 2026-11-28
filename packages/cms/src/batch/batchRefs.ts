/**
 * The citations of a batch file: `{ "$ref": "<name>" }`, anywhere in an operation, stands for the id the operation of
 * that name got earlier in the same run (`batchFile.ts`). Replaced before the operation runs; an operation citing a
 * name that has no id — never given, given later in the file, or given to an operation refused — is refused itself,
 * named, rather than run with a hole.
 */

/** A citation that cannot be replaced: the name, and why. */
export class UnresolvedRef extends Error {
  /**
   * @param name - the name cited
   * @param reason - why it has no id, in French
   */
  constructor(
    readonly name: string,
    reason: string
  ) {
    super(`« ${name} » ${reason}`)
    this.name = 'UnresolvedRef'
  }
}

/** What the run knows of each name: the id its operation got, or why it got none. */
export interface RefBook {
  /** The ids got so far, by name. */
  readonly ids: ReadonlyMap<string, number>
  /** The names whose operation was refused, with its refusal. */
  readonly refused: ReadonlyMap<string, string>
}

/**
 * Whether a value is a citation.
 * @param value - anything
 * @returns `true` for an object `{ "$ref": "<name>" }` with nothing else in it
 */
function isRef(value: unknown): value is { $ref: string } {
  return (
    typeof value === 'object' &&
    value !== null &&
    !Array.isArray(value) &&
    typeof (value as { $ref?: unknown }).$ref === 'string' &&
    Object.keys(value).length === 1
  )
}

/**
 * Replace every citation in a value by the id it stands for — a new value, the one given left as it was.
 * @param value - an operation's id, data or filter
 * @param book - the ids got so far, and the names refused
 * @returns the value with ids in place of citations
 * @throws {UnresolvedRef} at the first citation with no id
 */
export function resolveRefs<T>(value: T, book: RefBook): T {
  if (isRef(value)) {
    const id = book.ids.get(value.$ref)
    if (id !== undefined) return id as T
    const refused = book.refused.get(value.$ref)
    if (refused !== undefined) throw new UnresolvedRef(value.$ref, `a été refusée : ${refused}`)
    throw new UnresolvedRef(value.$ref, 'n’est le nom d’aucune opération faite avant celle-ci')
  }
  if (Array.isArray(value)) return value.map((each: unknown) => resolveRefs(each, book)) as T
  if (typeof value === 'object' && value !== null)
    return Object.fromEntries(
      Object.entries(value).map(([key, each]) => [key, resolveRefs(each, book)])
    ) as T
  return value
}
