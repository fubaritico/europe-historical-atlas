import clsx from 'clsx'
import { useStore } from 'zustand'

import { useTranslation } from '../../hooks/useTranslation'
import { AtlasLogo } from '../AtlasLogo'
import { LoadingProgress } from '../LoadingProgress'
import { TitleBand } from '../TitleBand'

import { usePictureTurn } from './hooks/usePictureTurn'
import { useReducedMotion } from './hooks/useReducedMotion'
import { SCREEN_FADE_MS, useScreenLeaving } from './hooks/useScreenLeaving'
import { LOADING_SCREEN_MESSAGES } from './i18n'
import { LoadingPictures } from './internal/LoadingPictures'

import type { InterfaceSide } from '../../state/atlasStore'
import type { CSSProperties } from 'react'

/** The atlas's name as lot B draws it, its « A » written « λ » for Cinzel's capitals to draw the atlas's « Λ ». */
const DRAWN_TITLE = 'Europe Historicλl λtlλs'

/** What the screen needs. */
export interface LoadingScreenProps {
  /** The store, read for the opening, its pictures and the first map's progress. */
  side: InterfaceSide
}

/**
 * The atlas's loading screen (ATLAS-523, Claude Design's plate 1a; the dev, 2026-12-03: « le même bandeau de titre
 * que les pages, le logo animé du lambda et la barre de chargement »): the pictures drawn for this visit in turn above
 * (`LoadingPictures`), the pages' title band across, then the atlas's Λ turning and the first map's progress. Up from
 * the page's first moment, over the map and the interface, until the map is wholly laid — then it fades out and is
 * gone. A failure meanwhile is said over it, by the map's notices, and it stays (`rules/error-handling.md`: never a
 * half-made map).
 *
 * The progress shows once the map has said its first step; before, the Λ turns alone.
 * @param props - the store's interface side
 * @param props.side - the store, read
 * @returns the screen; nothing once the atlas is open
 */
export function LoadingScreen({ side }: Readonly<LoadingScreenProps>) {
  // Store
  const opening = useStore(side.facts, (state) => state.opening)
  const pictures = useStore(side.facts, (state) => state.pictures)
  const loading = useStore(side.facts, (state) => state.loading)

  // Context
  const t = useTranslation(LOADING_SCREEN_MESSAGES)
  const still = useReducedMotion()

  // State
  const shown = usePictureTurn(pictures.length, still)
  const phase = useScreenLeaving(opening, still)

  // Render
  if (phase === 'gone') return null
  return (
    <section
      className={clsx('atlas-loading-screen', { 'is-leaving': phase === 'leaving' })}
      aria-label={t('screen')}
      aria-busy={opening}
      // How long it fades out, handed to the stylesheet: the same time after which it is unmounted.
      style={{ '--atlas-loading-screen-fade': `${String(SCREEN_FADE_MS)}ms` } as CSSProperties}
    >
      <LoadingPictures pictures={pictures} shown={shown} />
      <TitleBand title={t('title')} lettering={DRAWN_TITLE} />
      <div className="atlas-loading-screen__progress">
        <AtlasLogo
          tone="sombre"
          variant="pastille"
          animated={!still}
          motion="spin"
          className="atlas-loading-screen__logo"
        />
        {loading === null ? null : (
          <div className="atlas-loading">
            <LoadingProgress label={loading.label} percent={loading.percent} />
          </div>
        )}
      </div>
    </section>
  )
}
