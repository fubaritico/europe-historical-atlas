import { LoadingBarEnd } from './internal/LoadingBarEnd'

import type { CSSProperties } from 'react'

/** What the progress shows. */
export interface LoadingProgressProps {
  /** The step running, in the reader's language: « Tracé des frontières… ». */
  label: string
  /** How far, a whole percentage in `[0, 100]`. */
  percent: number
}

/**
 * A map's progress as Claude Design draws it (planche `MainB`, ATLAS-610): the step in italics, the bar in two rules with
 * an ornament at each end, the percentage in spaced capitals. One piece for the two places it is shown — the loading
 * screen of the first map (`LoadingScreen`, ATLAS-523) and the cartouche of a map made after it (`LoadingBar`) — so the
 * two say the same, the same way. Its look in `ui/styles/interface.css` (`.atlas-loading__…`).
 *
 * The bar carries its value and its step for a screen reader, so the percentage written under it is not said twice.
 * @param props - the step and how far
 * @param props.label - the step running
 * @param props.percent - how far
 * @returns the step, the bar and the percentage
 */
export function LoadingProgress({ label, percent }: Readonly<LoadingProgressProps>) {
  // Render
  return (
    <>
      <p className="atlas-loading__label">{label}</p>
      <div
        className="atlas-loading__track"
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percent}
        // How far the bar is filled, handed to the stylesheet: the look stays there.
        style={{ '--atlas-loading-value': `${String(percent)}%` } as CSSProperties}
      >
        <div className="atlas-loading__fill" />
        <LoadingBarEnd side="l" />
        <LoadingBarEnd side="r" />
      </div>
      <p className="atlas-loading__percent" aria-hidden="true">
        {`${String(percent)} %`}
      </p>
    </>
  )
}
