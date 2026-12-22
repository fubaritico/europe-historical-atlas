import type { Block, Field, Tab } from 'payload'

/**
 * The fields a record's data names that its collection does not have (the dev, 2026-11-28: « validation des
 * schémas »). **Payload drops an unknown field without a word**: `underauthorityof` for `underAuthorityOf` would be created
 * without its territory, and nothing would say it. So a batch refuses such data before it is written, naming each path —
 * inside a list, a group, a named tab or a block as well. A row, a collapsible or an unnamed tab holds its fields at
 * its parent's level, as Payload stores them.
 *
 * What a value is — a number for a relation, a point for a location — stays Payload's to check.
 */

/** The keys a list's or a block's line may carry beside its fields. */
const LINE_KEYS = new Set(['id'])

/** The keys a block's line carries beside its fields. */
const BLOCK_KEYS = new Set(['id', 'blockType', 'blockName'])

/**
 * Whether a value is a plain object.
 * @param value - anything
 * @returns `true` for an object that is not an array
 */
function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/**
 * The fields of a set of tabs at their parent's level: a named tab as a group of its fields, an unnamed one's lifted.
 * @param tabs - the tabs
 * @param named - where each field is set by its name
 */
function tabFields(tabs: readonly Tab[], named: Map<string, Field>): void {
  for (const tab of tabs) {
    if ('name' in tab && typeof tab.name === 'string')
      named.set(tab.name, { type: 'group', name: tab.name, fields: tab.fields })
    else for (const [name, each] of namedFields(tab.fields)) named.set(name, each)
  }
}

/**
 * The fields stored at one level, by name: a row's, a collapsible's and an unnamed tab's lifted to their parent.
 * @param fields - the fields of a collection, a group or a line
 * @returns each named field by its name
 */
function namedFields(fields: readonly Field[]): Map<string, Field> {
  const named = new Map<string, Field>()
  for (const field of fields) {
    if (field.type === 'tabs') tabFields(field.tabs, named)
    else if ('name' in field) named.set(field.name, field)
    else if ('fields' in field)
      for (const [name, each] of namedFields(field.fields)) named.set(name, each)
  }
  return named
}

/**
 * The unknown paths in the lines of a list or of blocks.
 * @param lines - the value, a list
 * @param field - the list's or the blocks' field
 * @param path - where the value is
 * @returns the unknown paths
 */
function unknownInLines(lines: readonly unknown[], field: Field, path: string): string[] {
  return lines.flatMap((line, at) => {
    const here = `${path}.${String(at)}`
    if (!isObject(line)) return []
    if (field.type === 'array') return unknownPaths(line, field.fields, `${here}.`, LINE_KEYS)
    if (field.type !== 'blocks') return []
    const block = (field.blocks as readonly Block[]).find((each) => each.slug === line.blockType)
    return block === undefined
      ? [`${here}.blockType`]
      : unknownPaths(line, block.fields, `${here}.`, BLOCK_KEYS)
  })
}

/**
 * Every path of a record's data that names no field of its collection.
 * @param data - the data, as a batch carries it
 * @param fields - the collection's fields, as Payload's built configuration gives them
 * @param prefix - the path of the level being read
 * @param extra - keys allowed at this level beside the fields
 * @returns the unknown paths, `lines.0.qoutation` style; empty when every key is a field
 */
export function unknownPaths(
  data: Readonly<Record<string, unknown>>,
  fields: readonly Field[],
  prefix = '',
  extra: ReadonlySet<string> = new Set()
): string[] {
  const named = namedFields(fields)
  return Object.entries(data).flatMap(([key, value]): string[] => {
    const path = `${prefix}${key}`
    if (extra.has(key)) return []
    const field = named.get(key)
    if (field === undefined) return [path]
    if (field.type === 'group' && isObject(value))
      return unknownPaths(value, field.fields, `${path}.`)
    if ((field.type === 'array' || field.type === 'blocks') && Array.isArray(value))
      return unknownInLines(value, field, path)
    return []
  })
}
