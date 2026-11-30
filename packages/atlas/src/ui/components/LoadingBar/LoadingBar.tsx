import { useStore } from 'zustand'

import type { InterfaceSide } from '../../../state/atlasStore'
import type { CSSProperties } from 'react'

/** What the bar needs. */
export interface LoadingBarProps {
  /** The store, read for the map being made. */
  side: InterfaceSide
}

/**
 * The loading bar of a map made after the first, **in a cartouche at the middle of the window** (the dev, 2026-11-29:
 * « la barre de chargement, je la verrai bien au milieu, dans un cartouche … avec ce qui se passe au-dessus, le
 * pourcentage, le progrès, toutes les infos qu'il faut »): the step running above, the bar, the percentage under it —
 * what the startup's bar says on its loading screen (`ui/progressOverlay`). Shown only while a map is made; the
 * startup's bar stays on its own screen (ATLAS-394).
 *
 * **Its own bar, not the design system's** (the dev, same day): it must say what the startup's says, and the
 * cartouche around it is his to draw — its hooks are listed in `ui/styles/interface.css`.
 *
 * The bar carries its value and its step for a screen reader, so the percentage written under it is not said twice;
 * the end is said by the century's selector, once the map is drawn.
 * @param props - the store's interface side
 * @param props.side - the store, read
 * @returns the cartouche; nothing while no map is being made
 */
export function LoadingBar({ side }: LoadingBarProps) {
  // Store
  const loading = useStore(side.facts, (state) => state.loading)

  // Render
  if (loading === null) return null
  return (
    <div className="atlas-loading">
      <p className="atlas-loading__label">{loading.label}</p>
      <div
        className="atlas-loading__track"
        role="progressbar"
        aria-label={loading.label}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={loading.percent}
        // How far the bar is filled, handed to the stylesheet: the look stays there.
        style={{ '--atlas-loading-value': `${String(loading.percent)}%` } as CSSProperties}
      >
        <div className="atlas-loading__fill" />
      </div>
      <p className="atlas-loading__percent" aria-hidden="true">
        {`${String(loading.percent)} %`}
      </p>
    </div>
  )
}
