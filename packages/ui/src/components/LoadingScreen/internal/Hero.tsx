import clsx from 'clsx'

import { HERO_TEMPLATES, heroTemplateOf } from '@europe-historical-atlas/core/data/heroes'

import { useHeroReady } from '../hooks/useHeroReady'

import { HeroFragment } from './HeroFragment'

import type { LoadingPicture } from '../../../state/atlasStore'
import type { HeroComposition } from '@europe-historical-atlas/core/data/heroes'

/** What a hero takes. */
export interface HeroProps {
  /** Its composition: a template, and a picture for each of its places. */
  composition: HeroComposition
  /** Its index in the visit — the first is fetched before the others. */
  index: number
  /** Every picture of the screen, where its fragments are found. */
  pictures: readonly LoadingPicture[]
  /** Whether it is the hero faded in. */
  shown: boolean
  /** The pictures whose file failed — off the screen. */
  failed: ReadonlySet<string>
  /**
   * A picture's file could not be loaded.
   * @param id - the picture's name
   * @returns nothing
   */
  onFailed: (id: string) => void
  /**
   * It is ready: each of its fragments decoded, or failed.
   * @param index - its index
   * @returns nothing
   */
  onSettled: (index: number) => void
}

/**
 * One hero of the loading screen (ATLAS-626, `files/plans/atlas/interstitial-heroes.md`): its fragments laid after its
 * template, the first under the others, each fading into the one beneath; in its template's tone — lot B's sepia. Laid at once and faded in when shown, so the next hero's files are fetched and decoded while
 * the one before is on screen. Says it is ready once every fragment is decoded or failed (`useHeroReady`).
 * @param props - the composition, its index, the pictures, whether it is shown, and what failed
 * @param props.composition - its composition
 * @param props.index - its index in the visit
 * @param props.pictures - every picture of the screen
 * @param props.shown - whether it is faded in
 * @param props.failed - the pictures whose file failed
 * @param props.onFailed - told when a fragment's file fails
 * @param props.onSettled - told once it is ready
 * @returns the hero
 * @throws {Error} when its composition names a template or a picture the screen does not have — refused when the page
 *   is read (`core/data/heroes.readLoadingPage`), never composed by the screen
 */
export function Hero({
  composition,
  index,
  pictures,
  shown,
  failed,
  onFailed,
  onSettled,
}: Readonly<HeroProps>) {
  // Derived
  const template = heroTemplateOf(composition, HERO_TEMPLATES)
  const fragments = composition.fragments.map((id) => {
    const picture = pictures.find((each) => each.id === id)
    if (picture === undefined) throw new Error(`the loading screen has no picture « ${id} »`)
    return picture
  })

  // Handlers
  const decoded = useHeroReady(composition, index, failed, onSettled)

  // Render
  return (
    <div
      className={clsx('atlas-loading-screen__hero', `is-${template.tone}`, { 'is-shown': shown })}
    >
      {fragments.map((picture, at) => {
        const slot = template.slots[at]
        if (slot === undefined || failed.has(picture.id)) return null
        return (
          <HeroFragment
            key={`${String(at)}-${picture.id}`}
            picture={picture}
            slot={slot}
            first={index === 0}
            onDecoded={decoded}
            onFailed={onFailed}
          />
        )
      })}
    </div>
  )
}
