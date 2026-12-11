import type { CartographerStoreHook } from '../../../../state/store'
import type { ReactNode } from 'react'

/** What the wrapper needs. */
export interface InertInImageModeProps {
  /** The store the mode is read from. */
  store: CartographerStoreHook
  /** What is set aside while the images are edited. */
  children: ReactNode
}

/**
 * Set a part of the chrome aside while the reference images are edited (CARTO-697, the ticket): the tools of the
 * drawing are **inert** — no click, no focus, no key — and dimmed. The wrapper has no box of its own
 * (`display: contents`), so the layout of what it holds is as it was.
 * @param props - the store and the part's content
 * @param props.store - the store the mode is read from
 * @param props.children - the part of the chrome
 * @returns the content, inert while the images are edited
 */
export function InertInImageMode({ store, children }: InertInImageModeProps) {
  // Store
  const imageMode = store((state) => state.imageMode)

  // Render
  return (
    <div className="image-mode-inert" inert={imageMode}>
      {children}
    </div>
  )
}
