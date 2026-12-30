import { optionId } from './optionId'

import type { RowWindow } from '../../../utils/rowWindow'

/**
 * The listbox's `aria-activedescendant`, as a spread: the option the keys' cursor is on, or nothing when it is on none —
 * no row reached yet, the row it was on filtered out, or scrolled so far that it is not in the page (`rowWindow`): the
 * attribute never names an element that does not exist. A key brings the row, and the attribute, back.
 * @param cursor - the keys' cursor
 * @param cursor.activeId - the territory it is on, or `null`
 * @param cursor.active - its index among the rows shown, `-1` when not shown
 * @param inView - which of the rows shown are in the page
 * @returns the attribute to spread on the list, or an empty object
 */
export function activeDescendant(
  cursor: {
    readonly activeId: string | null
    readonly active: number
  },
  inView: Pick<RowWindow, 'first' | 'end'>
): { 'aria-activedescendant'?: string } {
  return cursor.activeId === null || cursor.active < inView.first || cursor.active >= inView.end
    ? {}
    : { 'aria-activedescendant': optionId(cursor.activeId) }
}
