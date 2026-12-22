import { useDocumentDrawer } from '@payloadcms/ui'

/**
 * « Ajouter un élément »: Payload's drawer on a new element, this territory already chosen. Once created, the drawer
 * closes and the page reads the sequence again.
 * @param props - the territory
 * @param props.territory - its id
 * @param props.onCreate - called once an element is created
 * @returns the button and its drawer
 */
export function AddElement({
  territory,
  onCreate,
}: {
  territory: number | string
  onCreate: () => void
}) {
  const [ElementDrawer, ElementToggler, { closeDrawer }] = useDocumentDrawer({
    collectionSlug: 'authority-elements',
  })

  // Handlers
  const handleSave = () => {
    closeDrawer()
    onCreate()
  }

  // Render
  return (
    <>
      <ElementToggler className="btn btn--style-secondary btn--size-medium territory-sequence__add">
        Ajouter un élément
      </ElementToggler>
      <ElementDrawer initialData={{ territory }} onSave={handleSave} />
    </>
  )
}
