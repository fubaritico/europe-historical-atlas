import { useDocumentDrawer } from '@payloadcms/ui'

import { bandAbove, bandDetails, bandYears } from '../utils/bandWords'

import type { SequenceBand } from '../utils/sequenceLanes'

/**
 * An element of the list, in columns: the years it covers, what is above the territory — which opens it in Payload's
 * drawer — and the nature of the tie. The territory's own name is not repeated: this is its page.
 * @param props - the element
 * @param props.band - its band, for the years it covers
 * @param props.label - its whole name, written by the CMS, shown at the pointer
 * @param props.persons - how many persons it names
 * @param props.onChange - called once it is saved or removed
 * @returns the line
 */
export function ElementLine({
  band,
  label,
  persons,
  onChange,
}: {
  band: SequenceBand
  label: string
  persons: number
  onChange: () => void
}) {
  const [ElementDrawer, ElementToggler, { closeDrawer }] = useDocumentDrawer({
    collectionSlug: 'authority-elements',
    id: band.element.id,
  })

  // Handlers
  const handleDelete = () => {
    closeDrawer()
    onChange()
  }

  // Render
  return (
    <li className="territory-sequence__line" title={label}>
      <span className="territory-sequence__years">{bandYears(band)}</span>
      <ElementToggler className="territory-sequence__element">{bandAbove(band)}</ElementToggler>
      <span className="territory-sequence__details">{bandDetails(band, persons)}</span>
      <ElementDrawer onSave={onChange} onDelete={handleDelete} />
    </li>
  )
}
