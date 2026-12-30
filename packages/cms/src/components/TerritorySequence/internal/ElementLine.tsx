import { Button } from '@payloadcms/ui'

import { useElementDrawer } from '../hooks/useElementDrawer'
import { bandAbove, bandDetails, bandYears } from '../utils/bandWords'

import { RemoveElement } from './RemoveElement'

import type { SequenceBand } from '../utils/sequenceLanes'

/**
 * An element of the list, in columns: the years it covers, what is above the territory, the nature of the tie, then
 * « Modifier », which opens it in Payload's drawer, and « Supprimer » (CMS-845). The territory's own name is not
 * repeated: this is its page.
 * @param props - the element
 * @param props.band - its band, for the years it covers
 * @param props.label - its whole name, written by the CMS, shown at the pointer
 * @param props.persons - how many persons it names
 * @param props.onChange - called once it is saved or removed from its drawer
 * @param props.onRemove - called once « Supprimer » has put it in the bin
 * @returns the line
 */
export function ElementLine({
  band,
  label,
  persons,
  onChange,
  onRemove,
}: {
  band: SequenceBand
  label: string
  persons: number
  onChange: () => void
  onRemove: () => void
}) {
  const { ElementDrawer, openDrawer, handlers } = useElementDrawer(band.element.id, onChange)
  const described = `${bandAbove(band)}, ${bandYears(band)}`

  // Render
  return (
    <li className="territory-sequence__line" title={label}>
      <span className="territory-sequence__years">{bandYears(band)}</span>
      <span className="territory-sequence__above">{bandAbove(band)}</span>
      <span className="territory-sequence__details">{bandDetails(band, persons)}</span>
      <span className="territory-sequence__actions">
        <Button
          buttonStyle="secondary"
          size="small"
          margin={false}
          extraButtonProps={{ 'aria-label': `Modifier : ${described}` }}
          onClick={openDrawer}
        >
          Modifier
        </Button>
        <RemoveElement
          element={band.element.id}
          label={label}
          described={described}
          onRemoved={onRemove}
        />
      </span>
      <ElementDrawer {...handlers} />
    </li>
  )
}
