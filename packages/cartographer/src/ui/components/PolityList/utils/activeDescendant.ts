import { optionId } from './optionId'

/**
 * The listbox's `aria-activedescendant`, as a spread: the option the keys' cursor is on, or nothing when it is on none
 * (no row reached yet, or the row it was on no longer shown).
 * @param cursor - the keys' cursor
 * @param cursor.activeId - the polity it is on, or `null`
 * @param cursor.active - its index among the rows shown, `-1` when not shown
 * @returns the attribute to spread on the list, or an empty object
 */
export function activeDescendant(cursor: {
  readonly activeId: string | null
  readonly active: number
}): { 'aria-activedescendant'?: string } {
  return cursor.activeId === null || cursor.active < 0
    ? {}
    : { 'aria-activedescendant': optionId(cursor.activeId) }
}
