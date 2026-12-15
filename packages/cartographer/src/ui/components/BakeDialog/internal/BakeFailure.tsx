import { useTranslation } from '../../../hooks/useTranslation'
import { BAKE_DIALOG_MESSAGES } from '../i18n'
import { focusOnMount } from '../utils/focusOnMount'

import type { YearBakeStep } from '@europe-historical-atlas/core/pipeline/bakeProgress'

/** What the failure needs. */
export interface BakeFailureProps {
  /** The step the generation stopped at, `null` before the first. */
  step: YearBakeStep | null
  /** Why, in the computation's own words. */
  reason: string
}

/**
 * Where the generation stopped, in a sentence, and the computation's own words under it — an alert, the focus on it.
 * @param props - the step and the reason
 * @param props.step - the step it stopped at, `null` before the first
 * @param props.reason - why, in the computation's own words
 * @returns the alert
 */
export function BakeFailure({ step, reason }: BakeFailureProps) {
  // Context
  const t = useTranslation(BAKE_DIALOG_MESSAGES)

  // Render
  return (
    <div role="alert" tabIndex={-1} ref={focusOnMount}>
      <p className="short-dialogue__text">
        {step === null ? t('failedBeforeStep') : t('failedAt', { step: t(step) })}
      </p>
      <p className="bake-dialog__reason">{t('reason', { reason })}</p>
    </div>
  )
}
