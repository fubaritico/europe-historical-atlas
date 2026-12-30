import { ColorPicker } from '@fubaritico/react/ColorPicker'
import { Popover } from '@fubaritico/react/Popover'
import { useState } from 'react'

import { useColourPickerWords } from '../../../hooks/useColourPickerWords'
import { useTranslation } from '../../../hooks/useTranslation'
import { colourOrAutomatic } from '../../../utils/colourOrAutomatic'
import { TOOL_RAIL_MESSAGES } from '../i18n'

import type { ColorValue, HsvaColor } from '@fubaritico/behaviors'

/** The territory the swatch shows. */
export interface SwatchTerritory {
  /** Its name, verbatim. */
  name: string
  /** The colour it is painted in — the palette's when it has none of its own. */
  colour: string
  /** Its own colour as the picker holds it, or `null` for "automatic". */
  picked: HsvaColor | null
}

/** What the picker shows and does. */
export interface SwatchPickerProps {
  /** The territory whose colour it shows. */
  territory: SwatchTerritory
  /** A gesture in the picker ended on this colour, or on "automatic". */
  onColour: (picked: HsvaColor | null) => void
  /** Show the picker open from the start. */
  defaultOpen: boolean
}

/**
 * The swatch of a territory, and the picker it opens — with, beside its hex, the design system's « copy » and « paste »
 * (0.10.0, CARTO-465, the dev, 2026-11-17): copy a territory's colour, select another, paste it.
 * @param props - the territory, where a chosen colour goes, and whether it starts open
 * @param props.territory - the territory aimed at
 * @param props.onColour - a gesture ended on a colour
 * @param props.defaultOpen - show the picker open from the start
 * @returns the swatch and its picker
 */
export function SwatchPicker({ territory, onColour, defaultOpen }: SwatchPickerProps) {
  // Context
  const t = useTranslation(TOOL_RAIL_MESSAGES)
  const { labels, describeColor } = useColourPickerWords()

  // State
  // The picker's value during a gesture: it moves with every sample, and only its end reaches the document.
  const [draft, setDraft] = useState<HsvaColor | null>(territory.picked)

  // Derived
  const name = t('colourOf', { name: territory.name })

  // Handlers
  const handleOpenChange = (open: boolean) => {
    // Every opening starts from the document's colour, not from where an earlier gesture left the picker.
    if (open) setDraft(territory.picked)
  }
  const handleChange = (value: ColorValue) => {
    const picked = colourOrAutomatic(value)
    if (picked !== undefined) setDraft(picked)
  }
  // A gesture's end — a drag let go, a hex typed, a colour pasted (design system 0.10.0, CARTO-465) — reaches the document
  const handleChangeComplete = (value: ColorValue) => {
    const picked = colourOrAutomatic(value)
    if (picked !== undefined) onColour(picked)
  }

  // Render
  return (
    <Popover label={name} defaultOpen={defaultOpen} onOpenChange={handleOpenChange}>
      <Popover.Trigger
        className="tool-rail__swatch"
        aria-label={name}
        title={t('colourHint', { name: territory.name })}
        style={{ background: territory.colour }}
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
