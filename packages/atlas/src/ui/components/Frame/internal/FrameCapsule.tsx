import { Button } from '@fubaritico/react'
import clsx from 'clsx'

import type { FrameAction, FrameLateral, FrameTone } from '../frameProps'

/** What a capsule takes. */
interface FrameCapsuleProps {
  /** The button's word and what it does. */
  action: FrameAction
  /** Its tone. */
  tone: FrameTone
  /** Its laterals, or none. */
  lateral: FrameLateral
  /** Its place in the frame, when it sits astride the bottom edge. */
  className?: string
}

/**
 * A capsule: the design system's Button, dressed by the frame (Claude Design's planche 44), its laterals on each side.
 * @param props - the capsule's action, tone, laterals and place
 * @param props.action - the button's word and what it does
 * @param props.tone - its tone
 * @param props.lateral - its laterals, or none
 * @param props.className - its place in the frame
 * @returns the capsule
 */
export function FrameCapsule({ action, tone, lateral, className }: Readonly<FrameCapsuleProps>) {
  // Derived
  const laterals = lateral !== 'aucun'

  // Render
  return (
    <span className={clsx('fr-capsule', className)}>
      {laterals && <span className={`fr-lateral l ${lateral}`} aria-hidden="true" />}
      <Button type="button" className={clsx('fr-button', tone)} onClick={action.onAction}>
        {action.label}
      </Button>
      {laterals && <span className={`fr-lateral r ${lateral}`} aria-hidden="true" />}
    </span>
  )
}
