import { Tooltip, useTooltip } from '@fubaritico/react/Tooltip'
import { useRef } from 'react'

/**
 * A row's name in `{Overrides}`, cut with an ellipsis when it runs long, and its tooltip on hover (the dev, 2026-12-07:
 * *"au survol du nom du tracé une tooltip"*) — the whole of it: the stretch or the whole border, whom it separates and
 * what it sets. **A click on it opens the edit dialog**, as the pencil does (the dev, 2026-12-08: *"que les listes
 * soient cliquables … comme les villes ou les entités politiques"*): the name is the widest part of the row, so it is
 * the click's zone, the four buttons keeping their own. Its visible text is its accessible name (WCAG 2.5.3).
 * @param props - the name, the tooltip's text and the click
 * @param props.name - what the row shows
 * @param props.details - what the tooltip says
 * @param props.orphaned - whether no ring holds the stretch any more — the name in the alert ink
 * @param props.onOpen - the name was clicked, or ‹enter› pressed on it
 * @returns the name and its tooltip
 */
export function OverrideName({
  name,
  details,
  orphaned,
  onOpen,
}: {
  name: string
  details: string
  orphaned: boolean
  onOpen: () => void
}) {
  // Refs
  const ref = useRef<HTMLButtonElement>(null)

  // State
  const { open, triggerProps, bubbleProps } = useTooltip()

  // Render
  return (
    <>
      <button
        ref={ref}
        type="button"
        className="override-row__name"
        data-orphaned={orphaned}
        onClick={onOpen}
        {...triggerProps}
      >
        {name}
      </button>
      <Tooltip
        content={details}
        visible={open}
        targetRef={ref}
        placement="top"
        width={240}
        {...bubbleProps}
      />
    </>
  )
}
