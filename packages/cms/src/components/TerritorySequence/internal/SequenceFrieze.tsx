import { bandAbove, bandYears } from '../utils/bandWords'

import type { SequenceFrieze as Frieze, SequenceBand } from '../utils/sequenceLanes'

/**
 * Where a band stands on the axis, in percent.
 * @param band - the band
 * @param frieze - the frieze, for its axis
 * @returns its left edge and its width
 */
function placeOf(band: SequenceBand, frieze: Frieze): { left: string; width: string } {
  const years = frieze.to - frieze.from + 1
  return {
    left: `${String(((band.from - frieze.from) / years) * 100)}%`,
    width: `${String(((band.to - band.from + 1) / years) * 100)}%`,
  }
}

/**
 * The frieze of a territory's sequence « sous l'autorité de »: a band per element, on a second lane where two overlap,
 * an interregnum left empty. Hidden from a screen reader: the list under it says the same, element by element.
 * @param props - the frieze
 * @param props.frieze - its axis and its lanes
 * @returns the frieze
 */
export function SequenceFrieze({ frieze }: { frieze: Frieze }) {
  return (
    <div className="territory-sequence__frieze" aria-hidden="true">
      {frieze.lanes.map((lane) => (
        <div className="territory-sequence__lane" key={lane[0]?.element.id}>
          {lane.map((band) => (
            <div
              key={band.element.id}
              className={[
                'territory-sequence__band',
                `territory-sequence__band--${band.element.answersTo}`,
                ...(band.element.nature === 'homage' ? ['territory-sequence__band--homage'] : []),
                ...(band.open ? ['territory-sequence__band--open'] : []),
              ].join(' ')}
              style={placeOf(band, frieze)}
              title={`${bandAbove(band)}, ${bandYears(band)}`}
            >
              {bandAbove(band)}
            </div>
          ))}
        </div>
      ))}
      <div className="territory-sequence__axis">
        <span>{frieze.from}</span>
        <span>{frieze.to}</span>
      </div>
    </div>
  )
}
