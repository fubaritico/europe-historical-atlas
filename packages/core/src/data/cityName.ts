import { nameIn } from './periodName'

import type { ContentCity } from './contentFormat'
import type { NameLanguage } from './periodName'

/**
 * The name a city is written by on a map (CMS-495; the dev, 2026-11-21 and 22): **its name of the time, alone**, in
 * the reader's language — « Ancyre » on the map of 1100 — and, *"when a sheet has no name of the time, the place's
 * name as it is today"*. Each in the reader's language, else in the fallback's first that has one (English, then
 * French: the dev, 2026-12-04, ATLAS-448) — a name of the time in another language still wins over the place's today.
 *
 * One rule for the atlas and the Cartographer, so the two never name a city differently.
 * @param city - the city, its place and its name of the time
 * @param language - the reader's language
 * @returns the name to write
 */
export function cityName(
  city: Pick<ContentCity, 'place' | 'periodName'>,
  language: NameLanguage
): string {
  const ofTheTime = city.periodName === null ? null : nameIn(city.periodName, language)
  if (ofTheTime !== null) return ofTheTime.form
  const { fr, en } = city.place.name
  const today = nameIn(
    en === null
      ? [{ language: 'fr', form: fr }]
      : [
          { language: 'fr', form: fr },
          { language: 'en', form: en },
        ],
    language
  )
  // Never `null`: the table holds the French name, the fallback's last language — the `??` is for the type alone
  return today?.form ?? fr
}
