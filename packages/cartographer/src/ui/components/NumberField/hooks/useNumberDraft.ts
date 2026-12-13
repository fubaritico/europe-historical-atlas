import { useRef, useState } from 'react'

import type { ChangeEvent, KeyboardEvent } from 'react'

/** What a number field is bound by. */
export interface NumberRange {
  /** The lowest value. */
  min: number
  /** The highest value. */
  max: number
  /** What an arrow adds, and what ‹shift› + an arrow adds. */
  steps: { small: number; big: number }
  /** How many decimals the field shows at most. */
  decimals: number
}

/** A number being typed, and its gestures. */
export interface NumberDraft {
  /** What the field shows: what is typed, else the value in force. */
  shown: string
  /** A key typed: the value is shown at once, not recorded. */
  onType: (event: ChangeEvent<HTMLInputElement>) => void
  /** The field loses the focus: what was typed is recorded. */
  onBlur: () => void
  /** ‹enter› records, ‹escape› takes back, an arrow steps by one — ten with ‹shift›, as in Illustrator. */
  onKey: (event: KeyboardEvent<HTMLInputElement>) => void
}

/** What a field does with a number. */
export interface NumberDraftActions {
  /** A number was typed or stepped: show it now, record nothing. */
  onLive: (value: number) => void
  /**
   * The typing settled: record it, once. `false` when the value was refused — the field then puts back the value the
   * typing started from, so no preview of a keystroke stays on screen outside the history.
   */
  onSettle: (value: number) => boolean
}

/**
 * A number rounded to a count of decimals.
 * @param number - the number
 * @param decimals - how many decimals are kept
 * @returns the rounded number
 */
function roundedTo(number: number, decimals: number): number {
  const factor = 10 ** decimals
  return Math.round(number * factor) / factor
}

/**
 * What was typed, as a number kept within the range.
 * @param typed - the text typed
 * @param range - the bounds
 * @returns the number, or `null` when the text is not one
 */
function boundedWithin(typed: string, range: NumberRange): number | null {
  if (typed.trim() === '' || !Number.isFinite(Number(typed))) return null
  return Math.min(range.max, Math.max(range.min, Number(typed)))
}

/**
 * A number moved by a step, kept within the range and rounded to the field's decimals.
 * @param base - the number to move
 * @param delta - the step, negative to go down
 * @param range - the bounds and the decimals
 * @returns the number reached
 */
function steppedWithin(base: number, delta: number, range: NumberRange): number {
  return roundedTo(Math.min(range.max, Math.max(range.min, base + delta)), range.decimals)
}

/**
 * Say that what was typed is not a number.
 * @param typed - the text typed
 */
function sayNotNumber(typed: string): void {
  console.warn(`[Cartographer] "${typed}" is not a number; the field is taken back.`)
}

/**
 * Say that a number typed was brought back into range.
 * @param typed - the text typed
 * @param range - the bounds
 * @param kept - the number laid
 */
function sayOutOfRange(typed: string, range: NumberRange, kept: number): void {
  console.warn(
    `[Cartographer] ${typed} is out of ${String(range.min)}…${String(range.max)}; ${String(kept)} is laid.`
  )
}

/**
 * A number typed into a field. **It shows at once and records once**, as a slider does: each number the browser can read is
 * shown as it is typed or stepped with an arrow (‹shift› for ten, as in Illustrator, the dev's mockup of 2026-12-11); the
 * step of the history is recorded when the typing settles — ‹enter› or the loss of the focus. What cannot be read as a
 * number is said in the console and the field taken back; an out-of-range number is brought back into range, and said.
 * @param value - the value in force
 * @param range - the bounds and the steps
 * @param actions - what is done with a number
 * @returns what to show and the gestures
 */
export function useNumberDraft(
  value: number,
  range: NumberRange,
  actions: NumberDraftActions
): NumberDraft {
  // Refs
  // The value the field had when the typing began, to take it back and to tell a change from none.
  const started = useRef(value)

  // State
  // What is being typed, until it settles; `null` when nothing is.
  const [draft, setDraft] = useState<string | null>(null)

  // Handlers
  const settle = (typed: string) => {
    setDraft(null)
    const kept = boundedWithin(typed, range)
    if (kept === null) {
      sayNotNumber(typed)
      actions.onLive(started.current)
      return
    }
    if (kept !== Number(typed)) sayOutOfRange(typed, range, kept)
    // The number shown is the value rounded: settling on it again — retyped, or one step up and one down — is no change,
    // and the exact value is put back rather than recorded rounded.
    if (kept === roundedTo(started.current, range.decimals)) actions.onLive(started.current)
    else if (!actions.onSettle(kept)) actions.onLive(started.current)
  }
  const step = (event: KeyboardEvent<HTMLInputElement>) => {
    event.preventDefault()
    if (draft === null) started.current = value
    const base = boundedWithin(draft ?? String(value), range) ?? value
    const by = event.shiftKey ? range.steps.big : range.steps.small
    const next = steppedWithin(base, event.key === 'ArrowUp' ? by : -by, range)
    setDraft(String(next))
    actions.onLive(next)
  }

  // Return
  return {
    shown: draft ?? String(roundedTo(value, range.decimals)),
    onType: (event) => {
      if (draft === null) started.current = value
      setDraft(event.target.value)
      const live = boundedWithin(event.target.value, range)
      if (live !== null) actions.onLive(live)
    },
    onBlur: () => {
      if (draft !== null) settle(draft)
    },
    onKey: (event) => {
      if (event.key === 'ArrowUp' || event.key === 'ArrowDown') step(event)
      if (event.key === 'Enter' && draft !== null) settle(draft)
      if (event.key === 'Escape' && draft !== null) {
        setDraft(null)
        actions.onLive(started.current)
      }
    },
  }
}
