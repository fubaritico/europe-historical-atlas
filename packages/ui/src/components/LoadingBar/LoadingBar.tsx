import { useStore } from 'zustand'

import { Frame } from '../Frame'

import { LoadingBarEnd } from './internal/LoadingBarEnd'

import type { InterfaceSide } from '../../state/atlasStore'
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
 * what the startup's bar says on its loading screen (the atlas's `src/ui/progressOverlay`). Shown only while a map is made; the
 * startup's bar stays on its own screen (ATLAS-394).
 *
 * **Its own bar, not the design system's** (the dev, same day): it must say what the startup's says, and the
 * cartouche around it is the atlas's `Frame` (the dev, 2026-12-01), « Palmette » with the atlas's Λ on its top edge
 * (`displayLogo`). **Dressed as Claude Design's loading screen** (planche `MainB`, the dev's capture, 2026-11-30,
 * ATLAS-610): the step in italics, the track in two rules with an ornament at each end, the percentage in spaced
 * capitals — its hooks in `ui/styles/interface.css`.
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
    <Frame variant="palmette" displayLogo animateLogo className="atlas-loading">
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
        <LoadingBarEnd side="l" />
        <LoadingBarEnd side="r" />
      </div>
      <p className="atlas-loading__percent" aria-hidden="true">
        {`${String(loading.percent)} %`}
      </p>
    </Frame>
  )
}
