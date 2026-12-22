import { useDocumentDrawer } from '@payloadcms/ui'

import { bandYears } from '../utils/bandWords'

import type { SequenceBand } from '../utils/sequenceLanes'

/**
 * An element of the list: its name, which opens it in Payload's drawer, the years it covers, and its persons counted.
 * @param props - the element
 * @param props.band - its band, for the years it covers
 * @param props.label - its name, written by the CMS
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
    <li>
      <ElementToggler className="territory-sequence__element">{label}</ElementToggler>
      <span className="territory-sequence__years">
        {bandYears(band)}
        {persons > 0 && ` · ${String(persons)} personne${persons > 1 ? 's' : ''}`}
      </span>
      <ElementDrawer onSave={onChange} onDelete={handleDelete} />
    </li>
  )
}
