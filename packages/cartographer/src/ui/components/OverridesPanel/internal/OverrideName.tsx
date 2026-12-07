import { Tooltip, useTooltip } from '@fubaritico/react/Tooltip'
import { useRef } from 'react'

/**
 * A row's name in `{Overrides}`, cut with an ellipsis when it runs long, and its tooltip on hover (the dev, 2026-12-07:
 * *"au survol du nom du tracé une tooltip"*) — the whole of it: the stretch or the whole border, whom it separates and
 * what it sets. Not focusable — a name is no control; the details are the pointer's alone, the editor's screen-reader
 * courtesy (review A11Y-001 of CARTO-665, left open: a fifth stop per row would cost more than it gives).
 * @param props - the name and the tooltip's text
 * @param props.name - what the row shows
 * @param props.details - what the tooltip says
 * @param props.orphaned - whether no ring holds the stretch any more — the name in the alert ink
 * @returns the name and its tooltip
 */
export function OverrideName({
  name,
  details,
  orphaned,
}: {
  name: string
  details: string
  orphaned: boolean
}) {
  // Refs
  const ref = useRef<HTMLSpanElement>(null)

  // State
  const { open, triggerProps, bubbleProps } = useTooltip()

  // Render
  return (
    <>
      <span ref={ref} className="override-row__name" data-orphaned={orphaned} {...triggerProps}>
        {name}
      </span>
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
