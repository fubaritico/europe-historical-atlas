import { YEAR_BAKE_STEPS } from '@europe-historical-atlas/core/pipeline/bakeProgress'

import { autofocusOnOpen } from '../../../hooks/autofocusOnOpen'
import { useTranslation } from '../../../hooks/useTranslation'
import { BAKE_DIALOG_MESSAGES } from '../i18n'
import { stepRows } from '../utils/stepRows'

import type { YearBakeStep } from '@europe-historical-atlas/core/pipeline/bakeProgress'

/** What the list needs. */
export interface BakeStepsProps {
  /** The step under way, `null` while the command starts. */
  step: YearBakeStep | null
}

/**
 * The generation's steps in order, the done ones ticked, the one under way marked; above them one line saying the step
 * under way, the only text read aloud as it moves (review A11Y-001: the list changes only its classes, which a screen
 * reader does not announce). **That line takes the focus when the window opens** (review A11Y-003): on « Annuler », the
 * dialogue's only button, a stray ‹enter› would stop forty seconds of computation.
 * @param props - the step under way
 * @param props.step - the step under way, `null` while the command starts
 * @returns the line and the list
 */
export function BakeSteps({ step }: BakeStepsProps) {
  // Context
  const t = useTranslation(BAKE_DIALOG_MESSAGES)

  // Derived
  const progress =
    step === null
      ? t('starting')
      : t('progress', {
          index: String(YEAR_BAKE_STEPS.indexOf(step) + 1),
          total: String(YEAR_BAKE_STEPS.length),
          step: t(step),
        })

  // Render
  return (
    <>
      <p ref={autofocusOnOpen} tabIndex={-1} className="short-dialogue__text" aria-live="polite">
        {progress}
      </p>
      <ol className="bake-dialog__steps">
        {stepRows(step).map((row) => (
          <li
            key={row.step}
            className={`bake-dialog__step bake-dialog__step--${row.state}`}
            aria-current={row.state === 'current' ? 'step' : undefined}
          >
            {t(row.step)}
          </li>
        ))}
      </ol>
    </>
  )
}
