/**
 * The choice of several territories in `{Territories}` (CARTO-769, `s26`): an operating system's rules, the dev's call of
 * 2026-12-21 — a click chooses one, ‹ctrl› or ‹cmd› adds or takes out one, ‹shift› chooses the range from the anchor,
 * both add the range. Pure: the store keeps what it answers, the list says which keys were held.
 *
 * **The range is the rows shown**, in their order: a row the filter hides is never reached by a range (`s26`).
 */

/**
 * Whether the territories chosen are a choice of several — two or more — rather than the target alone (`s26`): then there
 * is no target, and the list's actions act on them all. The one place the threshold is written.
 * @param chosen - the territories chosen
 * @returns `true` from two
 */
export function isSeveral(chosen: readonly string[]): boolean {
  return chosen.length >= 2
}

/** Which keys a click on a row was made with — the four ways it changes the choice. */
export type ChoiceKeys = 'only' | 'toggle' | 'range' | 'add-range'

/** The territories chosen and the anchor a later range starts from. */
export interface TerritoryChoice {
  /** The territories chosen, in the order of the rows shown. */
  readonly chosen: readonly string[]
  /** The row a later ‹shift›-click ranges from — the last one clicked alone or with ‹ctrl›; `null` with none. */
  readonly anchor: string | null
}

/**
 * The keys a click was made with: ‹ctrl› or ‹cmd› toggles, ‹shift› ranges, both add the range.
 * @param event - the click's keys
 * @param event.ctrlKey - ‹ctrl› held
 * @param event.metaKey - ‹cmd› held
 * @param event.shiftKey - ‹shift› held
 * @returns how the click changes the choice
 */
export function choiceKeysOf(event: {
  readonly ctrlKey: boolean
  readonly metaKey: boolean
  readonly shiftKey: boolean
}): ChoiceKeys {
  const toggle = event.ctrlKey || event.metaKey
  if (event.shiftKey) return toggle ? 'add-range' : 'range'
  return toggle ? 'toggle' : 'only'
}

/**
 * The rows from the anchor to the row clicked, both included, in the order shown.
 * @param order - the rows shown, in their order
 * @param anchor - where the range starts; a row not shown, or none, starts it at the row clicked
 * @param id - the row clicked
 * @returns the rows of the range
 */
function rangeOf(order: readonly string[], anchor: string | null, id: string): string[] {
  const to = order.indexOf(id)
  const from = anchor === null ? -1 : order.indexOf(anchor)
  if (to < 0) return []
  if (from < 0) return [id]
  return order.slice(Math.min(from, to), Math.max(from, to) + 1)
}

/**
 * The choice after a click on a row.
 * @param current - the territories chosen before, and the anchor
 * @param id - the row clicked
 * @param keys - the keys it was made with
 * @param order - the rows shown, in their order
 * @returns the territories chosen after, in the order shown, and the anchor
 */
export function nextChoice(
  current: TerritoryChoice,
  id: string,
  keys: ChoiceKeys,
  order: readonly string[]
): TerritoryChoice {
  const shown = (ids: ReadonlySet<string>) => order.filter((row) => ids.has(row))
  switch (keys) {
    case 'only':
      return { chosen: [id], anchor: id }
    case 'toggle': {
      const chosen = new Set(current.chosen)
      if (chosen.has(id)) chosen.delete(id)
      else chosen.add(id)
      return { chosen: shown(chosen), anchor: id }
    }
    case 'range':
      return { chosen: rangeOf(order, current.anchor, id), anchor: current.anchor ?? id }
    case 'add-range':
      return {
        chosen: shown(new Set([...current.chosen, ...rangeOf(order, current.anchor, id)])),
        anchor: current.anchor ?? id,
      }
  }
}
