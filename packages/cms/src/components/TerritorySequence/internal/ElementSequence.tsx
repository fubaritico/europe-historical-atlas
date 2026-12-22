import { sequenceLanes } from '../utils/sequenceLanes'

import { ElementLine } from './ElementLine'
import { SequenceFrieze } from './SequenceFrieze'

import type { ListedElement } from '../utils/sequenceClient'

/**
 * A territory's dated sequence « sous l'autorité de »: the frieze, and its elements one by one.
 * @param props - the sequence
 * @param props.elements - its elements
 * @param props.onChange - called once an element is saved or removed
 * @returns the sequence, or the sentence that says there is none
 */
export function ElementSequence({
  elements,
  onChange,
}: {
  elements: readonly ListedElement[]
  onChange: () => void
}) {
  if (elements.length === 0)
    return (
      <p className="field-description">
        Aucun élément : on ne sait pas encore sous l’autorité de qui il est.
      </p>
    )

  // Derived
  const frieze = sequenceLanes(elements)
  const listed = new Map(elements.map((element) => [element.id, element]))
  const bands = frieze.lanes.flat().sort((a, b) => a.from - b.from || a.element.id - b.element.id)

  // Render
  return (
    <>
      <SequenceFrieze frieze={frieze} />
      <ol className="territory-sequence__elements" aria-label="Ses éléments, dans l’ordre">
        {bands.map((band) => (
          <ElementLine
            key={band.element.id}
            band={band}
            label={listed.get(band.element.id)?.label ?? `n° ${String(band.element.id)}`}
            persons={listed.get(band.element.id)?.persons ?? 0}
            onChange={onChange}
          />
        ))}
      </ol>
    </>
  )
}
