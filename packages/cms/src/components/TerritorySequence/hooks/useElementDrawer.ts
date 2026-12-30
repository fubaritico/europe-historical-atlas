import { useDocumentDrawer } from '@payloadcms/ui'

/**
 * Payload's drawer on an element « sous l'autorité de » — one way to open it from the frieze and from the list (CMS-845).
 * Payload closes it itself when the element is removed from it.
 * @param element - the element, by id
 * @param onChange - called once it is saved or removed
 * @returns the drawer, its toggler, the call that opens it, and what the drawer is handed
 */
export function useElementDrawer(element: number, onChange: () => void) {
  const [ElementDrawer, ElementToggler, { openDrawer }] = useDocumentDrawer({
    collectionSlug: 'authority-elements',
    id: element,
  })
  return {
    ElementDrawer,
    ElementToggler,
    openDrawer,
    handlers: { onSave: onChange, onDelete: onChange },
  }
}
