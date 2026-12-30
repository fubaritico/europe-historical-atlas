import { FriezeBand } from './FriezeBand'
import { SequenceAxis } from './SequenceAxis'

import type { SequenceFrieze as Frieze } from '../utils/sequenceLanes'
import type { CSSProperties } from 'react'

/**
 * The frieze of a territory's sequence « sous l'autorité de »: a band per element, which opens it, on a second lane where
 * two overlap, an interregnum left empty. Its axis is hidden from a screen reader: each band says its years.
 * @param props - the frieze
 * @param props.frieze - its axis and its lanes
 * @param props.onChange - called once an element is saved or removed
 * @returns the frieze
 */
export function SequenceFrieze({ frieze, onChange }: { frieze: Frieze; onChange: () => void }) {
  return (
    <div className="territory-sequence__frieze" role="group" aria-label="La frise">
      {/* One parent for every band: a band that changes lane at a save keeps its drawer open */}
      <div
        className="territory-sequence__lanes"
        style={{ '--lanes': frieze.lanes.length } as CSSProperties}
      >
        {frieze.lanes.flatMap((lane, index) =>
          lane.map((band) => (
            <FriezeBand
              key={band.element.id}
              band={band}
              lane={index}
              frieze={frieze}
              onChange={onChange}
            />
          ))
        )}
      </div>
      <SequenceAxis frieze={frieze} />
    </div>
  )
}
