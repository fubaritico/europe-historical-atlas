import { useElementDrawer } from '../hooks/useElementDrawer'
import { bandAbove, bandYears } from '../utils/bandWords'
import { placeOnAxis } from '../utils/sequenceLanes'

import type { SequenceBand, SequenceFrieze } from '../utils/sequenceLanes'
import type { CSSProperties } from 'react'

/**
 * Where a band stands: along the axis, in percent, and on its lane.
 * @param band - the band
 * @param lane - its lane, 0 on top
 * @param frieze - the frieze, for its axis
 * @returns its style
 */
function placeOf(band: SequenceBand, lane: number, frieze: SequenceFrieze): CSSProperties {
  const left = placeOnAxis(frieze, band.from)
  return {
    '--lane': lane,
    left: `${String(left * 100)}%`,
    width: `${String((placeOnAxis(frieze, band.to + 1) - left) * 100)}%`,
  } as CSSProperties
}

/**
 * A band of the frieze: an element from its start to its end, which opens it in Payload's drawer, as « Modifier » does
 * (CMS-845).
 * @param props - the band
 * @param props.band - the element and the years it covers
 * @param props.lane - its lane, 0 on top
 * @param props.frieze - the frieze, for its axis
 * @param props.onChange - called once the element is saved or removed
 * @returns the band
 */
export function FriezeBand({
  band,
  lane,
  frieze,
  onChange,
}: {
  band: SequenceBand
  lane: number
  frieze: SequenceFrieze
  onChange: () => void
}) {
  const { ElementDrawer, ElementToggler, handlers } = useElementDrawer(band.element.id, onChange)
  const described = `${bandAbove(band)}, ${bandYears(band)}`

  // Render
  return (
    <>
      <ElementToggler
        className={[
          'territory-sequence__band',
          `territory-sequence__band--${band.element.answersTo}`,
          ...(band.element.nature === 'homage' ? ['territory-sequence__band--homage'] : []),
          ...(band.open ? ['territory-sequence__band--open'] : []),
        ].join(' ')}
        style={placeOf(band, lane, frieze)}
        title={described}
        aria-label={`Ouvrir : ${described}`}
      >
        {bandAbove(band)}
      </ElementToggler>
      <ElementDrawer {...handlers} />
    </>
  )
}
