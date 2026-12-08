import { useState } from 'react'

import { useTranslation } from '../../../hooks/useTranslation'
import { LINE_STYLE_MESSAGES } from '../i18n'
import { settledOpacity } from '../utils/settledOpacity'

import type { ChangeEvent, KeyboardEvent } from 'react'

/** The opacity's row as it is being dragged or typed, and its gestures. */
export interface OpacityDraft {
  /** The number shown, in percent — empty when the rule's is in force. */
  shown: string
  /** Where the slider stands, in percent — 100 when the rule's is in force. */
  sliderValue: number
  /** The slider moves: shown, not laid. */
  onSlide: (value: number) => void
  /** The slider is let go: laid. */
  onSlideEnd: (value: number) => void
  /** A key typed in the number: shown, not laid. */
  onType: (event: ChangeEvent<HTMLInputElement>) => void
  /** The number loses the focus: laid. */
  onBlur: () => void
  /** ‹enter› lays the number, ‹escape› takes it back. */
  onKey: (event: KeyboardEvent<HTMLInputElement>) => void
}

/**
 * The opacity being dragged or typed, laid only when it settles — the slider's release, the number's ‹enter› or blur —
 * never at pointer rate: each opacity laid is a gesture, and a gesture per pointer move froze the panel over a long
 * stretch (the colour's lesson of 2026-12-08). A clamped number is said in the console.
 * @param opacity - the opacity in force, from `0` to `1`, `null` for the rule's
 * @param onOpacity - an opacity was laid, `null` for the rule's
 * @returns what to show and the gestures
 */
export function useOpacityDraft(
  opacity: number | null,
  onOpacity: (opacity: number | null) => void
): OpacityDraft {
  // Context
  const t = useTranslation(LINE_STYLE_MESSAGES)

  // State
  // What is being dragged or typed, in percent, until it settles; `null` when nothing is.
  const [draft, setDraft] = useState<string | null>(null)
  // Whether the number holds what the browser cannot read as one (« - », « 1e »): its value is then empty, and an empty
  // number would give the opacity back to the rule — so it lays nothing instead (review QUAL-002, 2026-12-08).
  const [unreadable, setUnreadable] = useState(false)

  // Derived
  const shown = draft ?? (opacity === null ? '' : String(Math.round(opacity * 100)))

  // Handlers
  const settle = (typed: string) => {
    setDraft(null)
    setUnreadable(false)
    if (unreadable) {
      console.warn(`[Cartographer] ${t('opacityUnreadable')}`)
      return
    }
    const { opacity: laid, clampedTo } = settledOpacity(typed)
    if (clampedTo !== null)
      console.warn(`[Cartographer] ${t('opacityClamped', { typed, kept: String(clampedTo) })}`)
    if (laid !== undefined) onOpacity(laid)
  }

  // Return
  return {
    shown,
    sliderValue: shown === '' ? 100 : Number(shown),
    onSlide: (value) => {
      setDraft(String(value))
    },
    onSlideEnd: (value) => {
      settle(String(value))
    },
    onType: (event) => {
      setDraft(event.target.value)
      setUnreadable(event.target.validity.badInput)
    },
    onBlur: () => {
      if (draft !== null) settle(draft)
    },
    onKey: (event) => {
      if (event.key === 'Enter' && draft !== null) settle(draft)
      if (event.key === 'Escape') {
        setDraft(null)
        setUnreadable(false)
      }
    },
  }
}
