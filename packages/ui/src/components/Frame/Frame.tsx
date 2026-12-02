import { Card } from '@fubaritico/react'
import clsx from 'clsx'
import { useId } from 'react'

import { FrameBand } from './internal/FrameBand'
import { FrameCapsule } from './internal/FrameCapsule'
import { FrameMedallion } from './internal/FrameMedallion'
import { FrameRules } from './internal/FrameRules'
import { framePiecesOf } from './utils/framePiecesOf'

import type { FrameProps } from './frameProps'

/**
 * The frame of the atlas's windows (the dev, 2026-11-30): **the dev's 15-slice** — five columns, three rows, the
 * corners and the middle marks fixed, the edges between them as long as the window needs —, its pieces SVG masks
 * painted with the frame's ink (`ui/styles/frame.css`, `ui/svg/frame/`, a folder per variant). The content is laid out
 * by the design system's `Card`, ghost: the frame dresses it, the Card spaces it; the button is the design system's
 * `Button`, dressed as Claude Design's capsule — astride the bottom edge or in the footer, as the variant says.
 *
 * A **named variant** (`variant`) fixes the whole frame; `pieces` replaces its pieces, to try a frame no variant names.
 * The window is named by its band's text, for a screen reader; its drawing is hidden from one.
 * @param props - the frame's variant, title, content, button, paper and pieces
 * @param props.variant - the named variant
 * @param props.title - the dark band's text, the window's name; none, no band
 * @param props.children - the content
 * @param props.action - the button, or none
 * @param props.night - whether it is the night frame, kept in reserve
 * @param props.displayLogo - the Λ on the top edge in place of the variant's ornament
 * @param props.animateLogo - whether that Λ turns
 * @param props.pieces - pieces replacing the variant's
 * @param props.className - the caller's class, for its layout
 * @returns the framed window
 */
export function Frame({
  variant,
  title,
  children,
  action,
  night = false,
  displayLogo = false,
  animateLogo = false,
  pieces,
  className,
}: Readonly<FrameProps>) {
  // Ids
  const titleId = useId()

  // Derived
  const drawn = framePiecesOf(variant, pieces, displayLogo)
  const { corner, top, bottom, buttonTone, lateral } = drawn

  // Render
  return (
    <section
      className={clsx(
        'fr',
        `k-${corner}`,
        `t-${top}`,
        // The variant's own class (its paper's bleed…) only with its own pieces.
        { [`v-${variant}`]: pieces === undefined, nuit: night },
        className
      )}
      aria-labelledby={title === undefined ? undefined : titleId}
    >
      <FrameRules />
      <Card variant="ghost" className="fr-body">
        <FrameBand id={titleId} title={title} />
        <Card.Body>{children}</Card.Body>
        {action !== undefined && bottom === 'pied' && (
          <Card.Footer>
            <FrameCapsule action={action} tone={buttonTone} lateral={lateral} />
          </Card.Footer>
        )}
      </Card>
      {top === 'lambda' && <FrameMedallion pieces={drawn} animated={animateLogo} />}
      {action !== undefined && bottom === 'bouton' && (
        <FrameCapsule
          action={action}
          tone={buttonTone}
          lateral={lateral}
          className="fr-mark-piece bottom"
        />
      )}
    </section>
  )
}
