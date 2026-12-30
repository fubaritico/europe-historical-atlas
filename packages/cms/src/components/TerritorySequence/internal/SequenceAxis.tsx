import { LATE, axisYears, placeOnAxis } from '../utils/sequenceLanes'

import type { SequenceFrieze } from '../utils/sequenceLanes'

/**
 * The axis under the frieze: the years the elements name, each at its place, and « sans fin connue » at the right when a
 * band is open — never a year standing for an end nobody knows.
 * @param props - the frieze
 * @param props.frieze - its axis and its lanes
 * @returns the axis
 */
export function SequenceAxis({ frieze }: { frieze: SequenceFrieze }) {
  const open = frieze.lanes.some((lane) => lane.some((band) => band.open))
  return (
    <div className="territory-sequence__axis" aria-hidden="true">
      {axisYears(frieze).map((year) => {
        const place = placeOnAxis(frieze, year)
        return (
          <span
            key={year}
            className={`territory-sequence__tick${place > LATE ? ' territory-sequence__tick--late' : ''}`}
            style={place > LATE ? { right: 0 } : { left: `${String(place * 100)}%` }}
          >
            {year}
          </span>
        )
      })}
      {open && <span className="territory-sequence__no-end">sans fin connue</span>}
    </div>
  )
}
