import { Button, RelationshipInput } from '@payloadcms/ui'
import { useId, useState } from 'react'

import { yearOf } from '../../YearField/utils/readYear'
import { YearField } from '../../YearField/YearField'
import { useAttachUnder } from '../hooks/useAttachUnder'

import { UnderResults } from './UnderResults'

/** What the gesture does, said above it. */
const ABOUT =
  'Une ville sans fiche à cette année reçoit la sienne ; une ville sous l’autorité d’un autre territoire est laissée telle quelle et dite.'

/**
 * Put cities under the territory's authority at a year: the year, the cities chosen by name, « Rattacher », and what
 * became of each.
 * @param props - the territory
 * @param props.territory - its id
 * @param props.proposedYear - the year proposed until one is typed: the last one its cities are entered at
 * @param props.onAttached - called once cities were attached
 * @returns the block
 */
export function AttachCities({
  territory,
  proposedYear,
  onAttached,
}: {
  territory: number | string
  proposedYear: number | null
  onAttached: () => void
}) {
  const yearId = useId()
  const [typedYear, setTypedYear] = useState<string | null>(null)
  const { places, setPlaces, results, running, attach } = useAttachUnder(territory, onAttached)

  // Derived
  const yearText = typedYear ?? (proposedYear === null ? '' : String(proposedYear))
  const year = yearOf(yearText)

  // Render
  return (
    <>
      <h4>Rattacher des villes</h4>
      <p className="field-description">{ABOUT}</p>
      <YearField
        id={yearId}
        text={yearText}
        valid={year !== null || yearText === ''}
        onType={setTypedYear}
      />
      <RelationshipInput
        path="territory-cities-places"
        relationTo={['places']}
        hasMany
        label="Villes"
        // Held while the cities are attached: a choice made meanwhile would be cleared by the answer
        readOnly={running}
        value={places}
        onChange={(chosen) => {
          // Payload hands `null` once the field is emptied, whatever its type says
          setPlaces(Array.isArray(chosen) ? chosen : [])
        }}
      />
      <Button
        buttonStyle="secondary"
        size="medium"
        disabled={running || year === null || places.length === 0}
        onClick={() => {
          if (year !== null) void attach(year)
        }}
      >
        {running ? 'Rattachement…' : 'Rattacher'}
      </Button>
      <UnderResults results={results} />
    </>
  )
}
