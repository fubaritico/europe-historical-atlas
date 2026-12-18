/**
 * How rare a written year of the ruler is, for a narrow screen to keep only the rarer ones (`data-every`,
 * `ui/styles/interface.css`).
 * @param year - a century's year
 * @returns `5` every fifth century, `2` every second, `1` otherwise
 */
export function yearRank(year: number): 1 | 2 | 5 {
  if (year % 500 === 0) return 5
  return year % 200 === 0 ? 2 : 1
}
