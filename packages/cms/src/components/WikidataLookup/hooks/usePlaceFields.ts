import { useField } from '@payloadcms/ui'

import { useFillMoment } from '../../../fields/useFillMoment'

import type { WikidataPlace } from '../../../wikidata/wikidataPlace'

/**
 * The place form's id, position and dates, filled from the item chosen — what Wikidata does not give is left as it is.
 * @returns how to fill them from a place
 */
export function usePlaceFields(): (place: WikidataPlace) => void {
  const location = useField<[number, number]>({ path: 'location' })
  const wikidata = useField<string>({ path: 'wikidata' })
  const fillMoment = useFillMoment()

  return (place: WikidataPlace): void => {
    wikidata.setValue(place.wikidata)
    if (place.coordinates !== null)
      location.setValue([place.coordinates.lon, place.coordinates.lat])
    if (place.existsFrom !== null) fillMoment('existsFrom', place.existsFrom)
    if (place.existsTo !== null) fillMoment('existsTo', place.existsTo)
  }
}
