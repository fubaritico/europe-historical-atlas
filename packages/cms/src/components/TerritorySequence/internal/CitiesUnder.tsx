import { useConfig } from '@payloadcms/ui'

import type { CityUnder } from '../utils/sequenceClient'

/**
 * The cities under the territory's authority, year by year, each opening its sheet. A year is folded until it is
 * opened: a kingdom has hundreds of them.
 * @param props - the cities
 * @param props.cities - the sheets under the territory, by year
 * @returns the years, or the sentence that says there is none
 */
export function CitiesUnder({ cities }: { cities: readonly CityUnder[] }) {
  const { config } = useConfig()

  // Derived
  const years = new Map<number | null, CityUnder[]>()
  for (const city of cities) {
    const same = years.get(city.year)
    if (same === undefined) years.set(city.year, [city])
    else same.push(city)
  }

  // Render
  if (cities.length === 0)
    return <p className="field-description">Aucune ville n’est sous son autorité.</p>
  return (
    <>
      {[...years].map(([year, sheets]) => (
        <details key={String(year)} className="territory-sequence__year">
          <summary>
            {year === null ? 'Sans année' : String(year)} — {sheets.length} ville
            {sheets.length > 1 ? 's' : ''}
          </summary>
          <ul>
            {sheets.map((city) => (
              <li key={city.id}>
                <a href={`${config.routes.admin}/collections/place-periods/${String(city.id)}`}>
                  {city.title}
                </a>
              </li>
            ))}
          </ul>
        </details>
      ))}
    </>
  )
}
