import { Button, ConfirmationModal, toast, useModal } from '@payloadcms/ui'
import { useId } from 'react'

import { trashElement } from '../utils/trashElement'

/**
 * « Supprimer » at the end of an element's line: asked first, then the element goes to the bin, from where it can be
 * restored (CMS-845). A refusal is said in a toast, the element left.
 * @param props - the element
 * @param props.element - its id
 * @param props.label - its whole name, said in the question
 * @param props.described - its suzerain and its years, told to a screen reader after « Supprimer »
 * @param props.onRemoved - called once it is in the bin
 * @returns the button and its question
 */
export function RemoveElement({
  element,
  label,
  described,
  onRemoved,
}: {
  element: number
  label: string
  described: string
  onRemoved: () => void
}) {
  const slug = `remove-element-${useId()}`
  const { openModal } = useModal()

  // Handlers
  const handleConfirm = async () => {
    const answer = await trashElement(element)
    if (!answer.ok) {
      toast.error(answer.message)
      return
    }
    toast.success('L’élément est à la corbeille.')
    onRemoved()
  }

  // Render
  return (
    <>
      <Button
        buttonStyle="secondary"
        size="small"
        margin={false}
        extraButtonProps={{ 'aria-label': `Supprimer : ${described}` }}
        onClick={() => {
          openModal(slug)
        }}
      >
        Supprimer
      </Button>
      <ConfirmationModal
        modalSlug={slug}
        heading="Supprimer cet élément ?"
        body={`« ${label} » ira à la corbeille de « Sous l’autorité de », d’où on peut le restaurer.`}
        confirmLabel="Supprimer"
        confirmingLabel="Suppression…"
        cancelLabel="Annuler"
        onConfirm={handleConfirm}
      />
    </>
  )
}
