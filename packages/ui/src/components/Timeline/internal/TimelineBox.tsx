import { Frame } from '../../Frame'

import type { ReactNode } from 'react'

/** What the box needs. */
export interface TimelineBoxProps {
  /** Its id, which the toggle names. */
  id: string
  /** Its name for a screen reader. */
  label: string
  /** The word in its dark header, « Frise ». */
  title: string
  /** Whether it is shown: hidden, it slides down out of sight and nothing in it is reached. */
  open: boolean
  /** What its ruler's cell holds: the ruler and the cursor. */
  children: ReactNode
}

/**
 * The frieze's box: the atlas's window frame, its variant « Carrés aux angles » (the dev, 2026-12-18), around lot B's
 * plate 15 inner rule — the dark header beside the ruler's cell; the layers will come under them, in the same columns
 * (ATLAS-358). **It stays mounted when hidden**, so it slides (`ui/styles/interface.css`, `.atlas-timeline__drawer`);
 * hidden, it is `inert`: neither a key nor a screen reader reaches it.
 * @param props - its id, its name, its header's word, whether it is shown and the ruler's cell
 * @param props.id - its id
 * @param props.label - its name for a screen reader
 * @param props.title - its header's word
 * @param props.open - whether it is shown
 * @param props.children - the ruler and the cursor
 * @returns the box
 */
export function TimelineBox({ id, label, title, open, children }: Readonly<TimelineBoxProps>) {
  // Render
  return (
    <div className="atlas-timeline__drawer" inert={!open}>
      <section id={id} className="atlas-timeline__box" aria-label={label}>
        <Frame variant="carres-aux-angles">
          <div className="atlas-timeline__in">
            <div className="atlas-timeline__head" aria-hidden="true">
              {title}
            </div>
            <div className="atlas-timeline__scale">{children}</div>
          </div>
        </Frame>
      </section>
    </div>
  )
}
