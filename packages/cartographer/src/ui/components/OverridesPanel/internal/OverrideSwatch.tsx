import { ColorPicker } from '@fubaritico/react/ColorPicker'
import { Popover } from '@fubaritico/react/Popover'
import { useState } from 'react'

import { useColourPickerWords } from '../../../hooks/useColourPickerWords'
import { inkToPicker, pickerToInk } from '../../../utils/borderInk'
import { colourOrAutomatic } from '../../../utils/colourOrAutomatic'

import type { ColorValue, HsvaColor } from '@fubaritico/behaviors'

/** What {@link OverrideSwatch} shows and reports. */
export interface OverrideSwatchProps {
  /** The ink the line is drawn in — its own or the rule's — what the square shows. */
  shown: string
  /** The ink the override sets, `null` when it sets none: what the picker opens on (*automatic*). */
  ink: string | null
  /** The square's accessible name. */
  label: string
  /** An ink was chosen, `null` for *automatic* — the rule's. */
  onInk: (ink: string | null) => void
  /** The picker open from the start — for the tests: jsdom cannot click a `popovertarget` open. */
  defaultOpen?: boolean
}

/**
 * A row's colour square in `{Overrides}` (the dev, 2026-12-07: *"au click sur carré de couleur on choisit la
 * couleur"*): the line's colour, the rule's when the override sets none; a click opens the design system's picker in a
 * popover, as the rail's swatch does (`ToolRail/internal/SwatchPicker`). Only a gesture's end reaches the document — a
 * drag let go, a hex typed — so one choice is one undoable step.
 * @param props - the colours, the name, the callback and the opening
 * @param props.shown - the ink the line is drawn in — its own or the rule's — what the square shows
 * @param props.ink - the ink the override sets, `null` when it sets none: what the picker opens on (*automatic*)
 * @param props.label - the square's accessible name
 * @param props.onInk - an ink was chosen, `null` for *automatic* — the rule's
 * @param props.defaultOpen - the picker open from the start — for the tests: jsdom cannot click a `popovertarget` open
 * @returns the square and its picker
 */
export function OverrideSwatch({
  shown,
  ink,
  label,
  onInk,
  defaultOpen = false,
}: OverrideSwatchProps) {
  // Context
  const { labels, describeColor } = useColourPickerWords()

  // State
  // The picker's value during a gesture: it moves with every sample, and only its end reaches the document.
  const [draft, setDraft] = useState<HsvaColor | null>(inkToPicker(ink))

  // Handlers
  const handleOpenChange = (open: boolean) => {
    // Every opening starts from the document's ink, not from where an earlier gesture left the picker.
    if (open) setDraft(inkToPicker(ink))
  }
  const handleChange = (value: ColorValue) => {
    const picked = colourOrAutomatic(value)
    if (picked !== undefined) setDraft(picked)
  }
  const handleChangeComplete = (value: ColorValue) => {
    const picked = colourOrAutomatic(value)
    if (picked !== undefined) onInk(pickerToInk(picked))
  }

  // Render
  return (
    <Popover label={label} defaultOpen={defaultOpen} onOpenChange={handleOpenChange}>
      <Popover.Trigger
        className="override-row__swatch"
        aria-label={label}
        style={{ background: shown }}
      />
      <Popover.Content className="tool-rail__picker">
        <ColorPicker
          value={draft}
          onChange={handleChange}
          onChangeComplete={handleChangeComplete}
          nullable
          density="compact"
          labels={labels}
          describeColor={describeColor}
        />
      </Popover.Content>
    </Popover>
  )
}
