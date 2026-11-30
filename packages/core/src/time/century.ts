/**
 * The century a year belongs to, counted as historians count it (ATLAS-522): there is no year zero, so the
 * 11th century runs from 1001 to 1100 and the map of 1100 is the 11th century's, not the 12th's.
 */

/**
 * The century of a year after Christ.
 * @param year - a historical year, 1 or later
 * @returns its century, 1 for the years 1 to 100
 * @throws {RangeError} when the year is not a whole year after Christ — no map of the atlas has one, so it is a
 *   defect to see, not a case to word over
 */
export function centuryOfYear(year: number): number {
  if (!Number.isInteger(year) || year < 1) {
    throw new RangeError(`centuryOfYear: ${String(year)} is not a year after Christ`)
  }
  return Math.ceil(year / 100)
}
